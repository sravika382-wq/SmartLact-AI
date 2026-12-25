# ============================================================
# ULTRA-OPTIMIZED 5-CLASS MILK YIELD CLASSIFICATION
# FAST-CONVERGENCE VERSION
#
# IMPROVEMENTS:
# ✅ Higher LR for faster convergence
# ✅ OneCycleLR Scheduler
# ✅ Faster training
# ✅ Removed fake TTA
# ✅ Dynamic LR during unfreezing
# ✅ Better convergence in fewer epochs
# ✅ Best model saving
# ============================================================

# ============================================================
# INSTALLS
# ============================================================

# !pip install albumentations -q

# ============================================================
# IMPORTS
# ============================================================


import os
import glob
import cv2
import random
import numpy as np
import pandas as pd



import torch
import torch.nn as nn
import torch.optim as optim
from torch.amp import autocast, GradScaler

from torch.utils.data import (
    Dataset,
    DataLoader,
    WeightedRandomSampler
)

from torchvision.models import (
    efficientnet_b4,
    EfficientNet_B4_Weights
)

import albumentations as A
from albumentations.pytorch import ToTensorV2

from sklearn.model_selection import train_test_split

from sklearn.metrics import (
    accuracy_score,
    f1_score,
    classification_report,
    confusion_matrix
)

import matplotlib.pyplot as plt
import seaborn as sns

# ============================================================
# REPRODUCIBILITY
# ============================================================

SEED = 42

random.seed(SEED)
np.random.seed(SEED)

torch.manual_seed(SEED)

if torch.cuda.is_available():
    torch.cuda.manual_seed_all(SEED)

# ============================================================
# DEVICE
# ============================================================

device = torch.device(
    "cuda" if torch.cuda.is_available() else "cpu"
)

print("Using device:", device)

# ============================================================
# PATHS
# ============================================================

CSV_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "project", "milk_yield_labels.csv"))

IMAGE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "B-mode_sonograms_bovine_mammary_gland"))

# ============================================================
# LOAD CSV
# ============================================================

df = pd.read_csv(CSV_PATH)

df['DMY'] = pd.to_numeric(
    df['DMY'],
    errors='coerce'
)

df = df.dropna(subset=['DMY'])

df = df[df['DMY'] > 0].reset_index(drop=True)

print("\nAfter cleaning:", df.shape)

# ============================================================
# LABEL CREATION
# ============================================================

def assign_label(d):

    if d <= 22:
        return 0

    elif d <= 32:
        return 1

    elif d <= 45:
        return 2

    elif d <= 58:
        return 3

    else:
        return 4

df['label'] = df['DMY'].apply(assign_label)

print("\nLabel Distribution:\n")
print(df['label'].value_counts())

# ============================================================
# BUILD IMAGE DATAFRAME
# ============================================================

records = []

for _, row in df.iterrows():

    cow = row['Cow'].split('_')[0]
    tp = int(row['Cow'].split('_')[1])

    folder = os.path.join(
        IMAGE_ROOT,
        cow
    )

    pattern = os.path.join(
        folder,
        f"{cow}_{tp}_*.png"
    )

    imgs = glob.glob(pattern)

    for img_path in imgs:

        records.append({

            'path': img_path,
            'label': row['label']
        })

img_df = pd.DataFrame(records)

print("\nTotal Images:", len(img_df))

print("\nOriginal Distribution:\n")
print(img_df['label'].value_counts())

# ============================================================
# CLASS-4 OVERSAMPLING
# ============================================================

class4_df = img_df[
    img_df['label'] == 4
]

if len(class4_df) > 0:
    oversample_n = min(500, len(class4_df) * 5)
    oversampled_class4 = class4_df.sample(
        n=oversample_n,
        replace=True,
        random_state=SEED
    )

    img_df = pd.concat([
        img_df,
        oversampled_class4
    ])

img_df = img_df.sample(
    frac=1,
    random_state=SEED
).reset_index(drop=True)

print("\nAfter Oversampling:\n")
print(img_df['label'].value_counts())

# ============================================================
# TRAIN TEST SPLIT
# ============================================================

train_df, test_df = train_test_split(

    img_df,

    test_size=0.2,

    stratify=img_df['label'],

    random_state=SEED
)

train_df = train_df.reset_index(drop=True)
test_df = test_df.reset_index(drop=True)

print("\nTrain:", len(train_df))
print("Test :", len(test_df))

# ============================================================
# ALBUMENTATIONS
# ============================================================

IMG_SIZE = 380

train_tfms = A.Compose([

    A.Resize(400,400),

    A.RandomCrop(
        width=380,
        height=380
    ),

    A.HorizontalFlip(p=0.5),

    A.VerticalFlip(p=0.2),

    A.Rotate(limit=10,p=0.5),

    A.RandomBrightnessContrast(
        brightness_limit=0.1,
        contrast_limit=0.1,
        p=0.5
    ),

    A.GaussianBlur(
        blur_limit=(3,3),
        p=0.2
    ),

    A.CoarseDropout(
        num_holes_range=(1,2),
        hole_height_range=(20,40),
        hole_width_range=(20,40),
        p=0.3
    ),

    A.Normalize(
        mean=(0.485,0.456,0.406),
        std=(0.229,0.224,0.225)
    ),

    ToTensorV2()
])

test_tfms = A.Compose([

    A.Resize(380,380),

    A.Normalize(
        mean=(0.485,0.456,0.406),
        std=(0.229,0.224,0.225)
    ),

    ToTensorV2()
])

# ============================================================
# DATASET
# ============================================================

class CowDataset(Dataset):

    def __init__(
        self,
        dataframe,
        transform=None
    ):

        self.df = dataframe.reset_index(drop=True)

        self.transform = transform

    def __len__(self):

        return len(self.df)

    def __getitem__(self, idx):

        row = self.df.iloc[idx]

        image = cv2.imread(
            row['path']
        )

        if image is None:
            raise ValueError(f"Cannot read image: {row['path']}")

        image = cv2.cvtColor(
            image,
            cv2.COLOR_BGR2RGB
        )

        if self.transform:

            image = self.transform(
                image=image
            )['image']

        label = int(row['label'])

        return image, label

# ============================================================
# BALANCED SAMPLER
# ============================================================

class_counts = train_df['label'].value_counts().sort_index()

weights = 1. / class_counts

sample_weights = train_df['label'].map(weights).values.copy()

sampler = WeightedRandomSampler(
    sample_weights,
    num_samples=len(sample_weights),
    replacement=True
)

# ============================================================
# DATALOADERS
# ============================================================

train_loader = DataLoader(

    CowDataset(train_df, train_tfms),

    batch_size=16,

    sampler=sampler,

    num_workers=0,

    pin_memory=True,

    drop_last=True
)

test_loader = DataLoader(

    CowDataset(test_df, test_tfms),

    batch_size=16,

    shuffle=False,

    num_workers=0,

    pin_memory=True
)

print("\nTrain Batches:", len(train_loader))
print("Test Batches :", len(test_loader))

# ============================================================
# MIXUP
# ============================================================

def mixup_data(x, y, alpha=0.4):

    lam = np.random.beta(alpha, alpha)

    batch_size = x.size()[0]

    index = torch.randperm(batch_size).to(device)

    mixed_x = (
        lam * x +
        (1 - lam) * x[index]
    )

    y_a, y_b = y, y[index]

    return mixed_x, y_a, y_b, lam

# ============================================================
# FOCAL LOSS
# ============================================================

class FocalLoss(nn.Module):

    def __init__(
        self,
        alpha=None,
        gamma=2
    ):

        super().__init__()

        self.alpha = alpha
        self.gamma = gamma

        self.ce = nn.CrossEntropyLoss(
            weight=alpha,
            reduction='none',
            label_smoothing=0.1
        )

    def forward(
        self,
        inputs,
        targets
    ):

        ce_loss = self.ce(inputs, targets)

        pt = torch.exp(-ce_loss)

        loss = (
            ((1 - pt) ** self.gamma)
            * ce_loss
        )

        return loss.mean()

# ============================================================
# CLASS WEIGHTS
# ============================================================

class_weights = torch.tensor([
    1.5,
    1.4,
    1.2,
    1.0,
    3.5
]).float().to(device)

# ============================================================
# MODEL
# ============================================================

class MilkNet(nn.Module):

    def __init__(self):

        super().__init__()

        self.backbone = efficientnet_b4(

            weights=EfficientNet_B4_Weights.DEFAULT
        )

        # Freeze backbone initially
        for param in self.backbone.features.parameters():
            param.requires_grad = False

        in_features = self.backbone.classifier[1].in_features

        self.backbone.classifier = nn.Sequential(

            nn.Dropout(0.5),

            nn.Linear(in_features,512),

            nn.BatchNorm1d(512),

            nn.SiLU(),

            nn.Dropout(0.4),

            nn.Linear(512,256),

            nn.BatchNorm1d(256),

            nn.SiLU(),

            nn.Dropout(0.3),

            nn.Linear(256,5)
        )

    def forward(self,x):

        return self.backbone(x)

model = MilkNet().to(device)

print("\nModel Ready!")

# ============================================================
# LOSS / OPTIMIZER
# ============================================================

criterion = FocalLoss(
    alpha=class_weights,
    gamma=2
)

optimizer = optim.AdamW(

    model.parameters(),

    lr=24e-4,

    weight_decay=1e-4
)

EPOCHS = 30

scheduler = optim.lr_scheduler.OneCycleLR(

    optimizer,

    max_lr=16e-4,

    epochs=EPOCHS,

    steps_per_epoch=len(train_loader)
)

# ============================================================
# BEST METRIC TRACKING
# ============================================================

best_f1 = 0

# AMP scaler for mixed precision
scaler = GradScaler(enabled=(device.type == 'cuda'))

# ============================================================
# TRAINING
# ============================================================

print("\nSTART TRAINING\n")

for epoch in range(EPOCHS):

    # ========================================================
    # GRADUAL UNFREEZING
    # ========================================================

    if epoch == 3:

        print("\nUNFREEZING LAST BLOCK...\n")

        for param in model.backbone.features[-2:].parameters():
            param.requires_grad = True

    if epoch == 7:

        print("\nUNFREEZING FULL BACKBONE...\n")
        torch.cuda.empty_cache()

        for param in model.backbone.features.parameters():
            param.requires_grad = True

    # ========================================================
    # TRAIN
    # ========================================================

    model.train()

    running_loss = 0

    train_preds = []
    train_true = []

    for images, labels in train_loader:

        images = images.to(device)
        labels = labels.to(device)

        optimizer.zero_grad()

        # ====================================================
        # MIXUP + AMP
        # ====================================================

        with autocast(device_type='cuda', enabled=(device.type == 'cuda')):

            if random.random() < 0.5:

                images, y_a, y_b, lam = mixup_data(
                    images,
                    labels
                )

                outputs = model(images)

                loss = (
                    lam * criterion(outputs, y_a)
                    +
                    (1 - lam) * criterion(outputs, y_b)
                )

            else:

                outputs = model(images)

                loss = criterion(
                    outputs,
                    labels
                )

        scaler.scale(loss).backward()

        scaler.unscale_(optimizer)
        torch.nn.utils.clip_grad_norm_(
            model.parameters(),
            1.0
        )

        scaler.step(optimizer)
        scaler.update()

        # IMPORTANT
        scheduler.step()

        running_loss += (
            loss.item() * images.size(0)
        )

        preds = torch.argmax(
            outputs,
            dim=1
        )

        train_preds.extend(
            preds.detach().cpu().numpy()
        )

        train_true.extend(
            labels.detach().cpu().numpy()
        )

    # ========================================================
    # TRAIN METRICS
    # ========================================================

    avg_loss = (
        running_loss / len(train_loader.dataset)
    )

    train_acc = accuracy_score(
        train_true,
        train_preds
    )

    train_f1 = f1_score(
        train_true,
        train_preds,
        average='macro'
    )

    # ========================================================
    # VALIDATION
    # ========================================================

    model.eval()

    val_preds = []
    val_true = []

    with torch.no_grad():

        for images, labels in test_loader:

            images = images.to(device)

            # SIMPLE FORWARD PASS
            logits = model(images)

            preds = torch.argmax(
                logits,
                dim=1
            )

            val_preds.extend(
                preds.cpu().numpy()
            )

            val_true.extend(
                labels.numpy()
            )

    val_acc = accuracy_score(
        val_true,
        val_preds
    )

    val_f1 = f1_score(
        val_true,
        val_preds,
        average='macro'
    )

    # ========================================================
    # PRINT
    # ========================================================

    current_lr = optimizer.param_groups[0]['lr']

    print(f"\nEpoch {epoch+1}/{EPOCHS}")

    print(f"LR        : {current_lr:.6f}")

    print(f"Loss      : {avg_loss:.4f}")

    print(f"Train Acc : {train_acc:.4f}")
    print(f"Train F1  : {train_f1:.4f}")

    print(f"Val Acc   : {val_acc:.4f}")
    print(f"Val F1    : {val_f1:.4f}")

    # ========================================================
    # SAVE BEST MODEL
    # ========================================================

    if val_f1 > best_f1:

        best_f1 = val_f1

        torch.save(
            model.state_dict(),
            "best_milk_model_b4.pth"
        )

        print("BEST MODEL SAVED!")

# ============================================================
# SAVE FINAL MODEL
# ============================================================

torch.save(
    model.state_dict(),
    "last_milk_model_b4.pth"
)

print("\nFINAL MODEL SAVED!")

# ============================================================
# LOAD BEST MODEL
# ============================================================

print("\nLOADING BEST MODEL...\n")

model.load_state_dict(

    torch.load(
        "best_milk_model_b4.pth",
        map_location=device,
        weights_only=True
    )
)

# ============================================================
# FINAL TEST
# ============================================================

model.eval()

all_preds = []
all_true = []

with torch.no_grad():

    for images, labels in test_loader:

        images = images.to(device)

        logits = model(images)

        preds = torch.argmax(
            logits,
            dim=1
        )

        all_preds.extend(
            preds.cpu().numpy()
        )

        all_true.extend(
            labels.numpy()
        )

# ============================================================
# FINAL RESULTS
# ============================================================

final_acc = accuracy_score(
    all_true,
    all_preds
)

final_f1 = f1_score(
    all_true,
    all_preds,
    average='macro'
)

print("\n" + "="*60)

print("FINAL RESULTS")

print("="*60)

print(f"\nAccuracy : {final_acc:.4f}")
print(f"Macro F1 : {final_f1:.4f}")

print("\nClassification Report:\n")

print(
    classification_report(
        all_true,
        all_preds,
        zero_division=0
    )
)

# ============================================================
# CONFUSION MATRIX
# ============================================================

cm = confusion_matrix(
    all_true,
    all_preds
)

plt.figure(figsize=(8,6))

sns.heatmap(
    cm,
    annot=True,
    fmt='d',
    cmap='Blues'
)

plt.title("Confusion Matrix")

plt.xlabel("Predicted")
plt.ylabel("True")

plt.tight_layout()
plt.savefig("confusion_matrix.png", dpi=150)
print("\nConfusion matrix saved to confusion_matrix.png")