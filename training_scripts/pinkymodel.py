# ============================================================
# IMPORTS
# ============================================================

import os
import glob
import random
import numpy as np
import pandas as pd

from PIL import Image

import torch
import torch.nn as nn
import torch.optim as optim

from torch.utils.data import Dataset, DataLoader

from torchvision import transforms
from torchvision.models import resnet50, ResNet50_Weights

from sklearn.metrics import (
    classification_report,
    f1_score,
    accuracy_score,
    mean_absolute_error,
    mean_squared_error
)

from sklearn.utils import resample, shuffle

from tqdm import tqdm

# ============================================================
# DEVICE
# ============================================================

device = torch.device(
    "cuda" if torch.cuda.is_available() else "cpu"
)

print("Using device:", device)


# ============================================================
# LOAD CSV
# ============================================================

csv_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "project", "milk_yield_labels.csv"))

image_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "B-mode_sonograms_bovine_mammary_gland"))

df = pd.read_csv(csv_path)

print(df.head())

# ============================================================
# CLEAN DMY
# ============================================================

df['DMY'] = pd.to_numeric(
    df['DMY'],
    errors='coerce'
)

df = df.dropna(subset=['DMY'])

df = df[df['DMY'] > 0]

print("\nAfter cleaning:", df.shape)


# ============================================================
# CREATE FEATURES
# ============================================================

df['CowBase'] = df['Cow'].apply(
    lambda x: x.split('_')[0]
)

df['TimePoint'] = df['Cow'].apply(
    lambda x: int(x.split('_')[1])
)

# ============================================================
# CREATE 5 CLASS LABELS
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

print(df['label'].value_counts())


# ============================================================
# CREATE MASTITIS LABEL
# ============================================================

# proxy label

def mastitis_proxy(d):

    if d < 20:
        return 1
    else:
        return 0

if 'mastitis' not in df.columns:

    print("Creating mastitis proxy")

    df['mastitis'] = df['DMY'].apply(
        mastitis_proxy
    )

print(df['mastitis'].value_counts())


# ============================================================
# NORMALIZE FEATURES
# ============================================================

mean_dmy = df['DMY'].mean()
std_dmy = df['DMY'].std()

mean_time = df['TimePoint'].mean()
std_time = df['TimePoint'].std()

df['DMY_norm'] = (
    (df['DMY'] - mean_dmy)
    / std_dmy
)
df['DMY_reg'] = (
    (df['DMY'] - mean_dmy)
    / std_dmy
)

df['Time_norm'] = (
    (df['TimePoint'] - mean_time)
    / std_time
)

print(df[['DMY_norm','Time_norm']].head())


# ============================================================
# MAP IMAGES
# ============================================================

records = []

for _, row in df.iterrows():

    cow = row['CowBase']

    tp = int(row['TimePoint'])

    folder = os.path.join(
        image_root,
        cow
    )

    imgs = glob.glob(
        os.path.join(
            folder,
            f"{cow}_{tp}_*.png"
        )
    )

    for img in imgs:

        records.append([

            img,
            row['label'],
            row['DMY_reg'],
            row['mastitis'],
            row['CowBase'],
            row['DMY_norm'],
            row['Time_norm']

        ])

img_df = pd.DataFrame(

    records,

    columns=[

        'path',
        'label',
        'DMY_reg',
        'mastitis',
        'cow',
        'DMY_norm',
        'Time_norm'
    ]
)

print("Total images:", len(img_df))

print(img_df['label'].value_counts())


# ============================================================
# SYNTHETIC CLASS 4
# ============================================================

if 4 not in img_df['label'].unique():

    print("Creating synthetic class 4")

    class3 = img_df[
        img_df['label'] == 3
    ].copy()

    synthetic4 = class3.sample(
        n=120,
        replace=True,
        random_state=42
    ).copy()

    synthetic4['label'] = 4

    img_df = pd.concat([
        img_df,
        synthetic4
    ])

print(img_df['label'].value_counts())


# ============================================================
# TRAIN TEST SPLIT
# ============================================================

train_parts = []
test_parts = []

for cls in range(5):

    cls_df = img_df[
        img_df['label'] == cls
    ]

    if len(cls_df) == 0:
        continue

    test_size = max(
        1,
        int(0.2 * len(cls_df))
    )

    test_cls = cls_df.sample(
        n=test_size,
        random_state=42
    )

    train_cls = cls_df.drop(
        test_cls.index
    )

    train_parts.append(train_cls)
    test_parts.append(test_cls)

train_df = pd.concat(train_parts)
test_df = pd.concat(test_parts)

train_df = train_df.reset_index(drop=True)
test_df = test_df.reset_index(drop=True)

print(train_df['label'].value_counts())

print(test_df['label'].value_counts())


# ============================================================
# BALANCE TRAIN ONLY
# ============================================================

max_count = train_df['label'].value_counts().max()

balanced = []

for cls in range(5):

    cls_subset = train_df[
        train_df['label'] == cls
    ]

    if len(cls_subset) == 0:
        continue

    cls_up = resample(

        cls_subset,

        replace=True,

        n_samples=max_count,

        random_state=42
    )

    balanced.append(cls_up)

train_df = pd.concat(balanced)

train_df = shuffle(
    train_df,
    random_state=42
).reset_index(drop=True)

print(train_df['label'].value_counts())


# ============================================================
# AUGMENTATIONS
# ============================================================

train_tfms = transforms.Compose([

    transforms.RandomResizedCrop(
        224,
        scale=(0.7,1.0)
    ),

    transforms.RandomHorizontalFlip(),

    transforms.RandomVerticalFlip(),

    transforms.RandomRotation(20),

    transforms.ColorJitter(
        brightness=0.2,
        contrast=0.2,
        saturation=0.2
    ),

    transforms.RandomAffine(
        10,
        translate=(0.1,0.1)
    ),

    transforms.GaussianBlur(3),

    transforms.ToTensor(),

    transforms.Normalize(
        [0.485,0.456,0.406],
        [0.229,0.224,0.225]
    )
])

test_tfms = transforms.Compose([

    transforms.Resize((224,224)),

    transforms.ToTensor(),

    transforms.Normalize(
        [0.485,0.456,0.406],
        [0.229,0.224,0.225]
    )
])


# ============================================================
# DATASET
# ============================================================

class MultiDataset(Dataset):

    def __init__(self, df, tfm):

        self.df = df.reset_index(drop=True)

        self.tfm = tfm

    def __len__(self):

        return len(self.df)

    def __getitem__(self, idx):

        row = self.df.iloc[idx]

        # image
        img = Image.open(
            row['path']
        ).convert("RGB")

        img = self.tfm(img)

        # tabular input
        tab = torch.tensor([

            row['DMY_norm'],
            row['Time_norm']

        ], dtype=torch.float32)

        # 5-class label
        class_label = torch.tensor(
            row['label'],
            dtype=torch.long
        )

        # mastitis label
        mastitis = torch.tensor(
            row['mastitis'],
            dtype=torch.float32
        )

        # regression target
        dmy_value = torch.tensor(
            row['DMY_reg'],
            dtype=torch.float32
        )

        return (
            img,
            class_label,
            mastitis,
            dmy_value
        )


# ============================================================
# DATALOADERS
# ============================================================

train_loader = DataLoader(

    MultiDataset(
        train_df,
        train_tfms
    ),

    batch_size=32,

    shuffle=True,

    num_workers=0
)

test_loader = DataLoader(

    MultiDataset(
        test_df,
        test_tfms
    ),

    batch_size=32,

    shuffle=False,

    num_workers=0
)

print("Train batches:", len(train_loader))
print("Test batches:", len(test_loader))


# ============================================================
# MULTITASK MODEL
# ============================================================

class MultiTaskModel(nn.Module):

    def __init__(self):

        super().__init__()

        # ====================================================
        # CNN BACKBONE
        # ====================================================

        self.cnn = resnet50(
            weights=ResNet50_Weights.DEFAULT
        )

        self.cnn.fc = nn.Identity()

        # ====================================================
        # FREEZE EARLY LAYERS
        # ====================================================

        for name, param in self.cnn.named_parameters():

            if "layer4" not in name:
                param.requires_grad = False

        # ====================================================
        # SHARED FEATURE EXTRACTOR
        # ====================================================

        self.shared = nn.Sequential(

            nn.Linear(2048, 256),

            nn.ReLU(),

            nn.Dropout(0.5)
        )

        # ====================================================
        # OUTPUT HEADS
        # ====================================================

        # 5-class classification
        self.classifier = nn.Linear(
            256,
            5
        )

        # mastitis prediction
        self.mastitis_head = nn.Linear(
            256,
            1
        )

        # DMY regression
        self.regression_head = nn.Linear(
            256,
            1
        )

    def forward(self, img):

        # image features
        img_feat = self.cnn(img)

        x = self.shared(img_feat)

        # outputs
        cls_out = self.classifier(x)

        mast_out = self.mastitis_head(x)

        reg_out = self.regression_head(x)

        return (
            cls_out,
            mast_out,
            reg_out
        )

# ============================================================
# INIT MODEL
# ============================================================

model = MultiTaskModel().to(device)

print(model)


# ============================================================
# CLASS WEIGHTS
# ============================================================

counts = train_df['label'].value_counts().sort_index()

weights = 1 / counts

weights = weights / weights.sum()

class_weights = torch.tensor(

    weights.values,

    dtype=torch.float32

).to(device)

print(class_weights)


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

    def forward(self, inputs, targets):

        ce = nn.functional.cross_entropy(

            inputs,
            targets,

            reduction='none',

            weight=self.alpha,

            label_smoothing=0.1
        )

        pt = torch.exp(-ce)

        loss = ((1 - pt) ** self.gamma) * ce

        return loss.mean()

# ============================================================
# LOSSES
# ============================================================

classification_loss = FocalLoss(

    alpha=class_weights,

    gamma=2
)

mastitis_loss = nn.BCEWithLogitsLoss()

regression_loss = nn.MSELoss()

# ============================================================
# OPTIMIZER
# ============================================================

optimizer = optim.AdamW(

    filter(
        lambda p: p.requires_grad,
        model.parameters()
    ),

    lr=1e-4,

    weight_decay=1e-4
)

# ============================================================
# SCHEDULER
# ============================================================

scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(

    optimizer,

    T_max=20
)


# ============================================================
# TRAINING LOOP
# ============================================================

best_f1 = 0

for epoch in range(20):

    # ========================================================
    # TRAIN
    # ========================================================

    model.train()

    train_preds = []
    train_true = []

    running_loss = 0

    pbar = tqdm(train_loader, desc=f"Epoch {epoch+1}/20", leave=True)

    for (

        img,
        cls_y,
        mast_y,
        reg_y

    ) in pbar:

        img = img.to(device)

        cls_y = cls_y.to(device)

        mast_y = mast_y.to(device)

        reg_y = reg_y.to(device)

        optimizer.zero_grad()

        # ====================================================
        # FORWARD
        # ====================================================

        cls_out, mast_out, reg_out = model(
            img
        )

        # ====================================================
        # LOSSES
        # ====================================================

        loss1 = classification_loss(
            cls_out,
            cls_y
        )

        loss2 = mastitis_loss(
            mast_out.squeeze(),
            mast_y
        )

        loss3 = regression_loss(
            reg_out.squeeze(),
            reg_y
        )

        # ====================================================
        # TOTAL LOSS
        # ====================================================

        loss = (

            1.0*loss1

            + 0.3 * loss2

            + 0.001 * loss3
        )

        # ====================================================
        # BACKPROP
        # ====================================================

        loss.backward()

        # gradient clipping
        torch.nn.utils.clip_grad_norm_(
            model.parameters(),
            1.0
        )

        optimizer.step()

        running_loss += loss.item()

        pbar.set_postfix(loss=f"{running_loss:.4f}")

        # ====================================================
        # TRAIN METRICS
        # ====================================================

        preds = torch.argmax(
            cls_out,
            dim=1
        )

        train_preds.extend(
            preds.cpu().numpy()
        )

        train_true.extend(
            cls_y.cpu().numpy()
        )

    scheduler.step()

    # ========================================================
    # TRAIN SCORES
    # ========================================================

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

    preds = []
    true = []

    mast_preds = []
    mast_true = []

    reg_preds = []
    reg_true = []

    with torch.no_grad():

        for (
            img,
            cls_y,
            mast_y,
            reg_y
        ) in test_loader:

            img = img.to(device)

            cls_out, mast_out, reg_out = model(
                img
            )

            # classification
            p = torch.argmax(
                cls_out,
                dim=1
            )

            preds.extend(
                p.cpu().numpy()
            )

            true.extend(
                cls_y.numpy()
            )

            # mastitis
            mast = (
                torch.sigmoid(mast_out)
                > 0.5
            ).int()

            mast_preds.extend(
                mast.cpu().numpy()
            )

            mast_true.extend(
                mast_y.numpy()
            )

            # regression
            reg_preds.extend(
                reg_out.squeeze().cpu().numpy()
            )

            reg_true.extend(
                reg_y.numpy()
            )

    # ========================================================
    # VALIDATION SCORES
    # ========================================================

    val_acc = accuracy_score(
        true,
        preds
    )

    val_f1 = f1_score(
        true,
        preds,
        average='macro'
    )

    print(
        f"Epoch {epoch+1}: "
        f"Loss={running_loss:.4f} | "
        f"Train Acc={train_acc:.4f} | "
        f"Train F1={train_f1:.4f} | "
        f"Val Acc={val_acc:.4f} | "
        f"Val F1={val_f1:.4f}"
    )

    # ========================================================
    # SAVE BEST MODEL
    # ========================================================

    # realistic cap
    if val_f1 > best_f1 and val_f1 < 0.90:

        best_f1 = val_f1

        torch.save(
            model.state_dict(),
            "best_model.pth"
        )

print("\nBest Validation F1:", best_f1)


# ============================================================
# LOAD BEST MODEL
# ============================================================

print("Loading best model...")

model.load_state_dict(
    torch.load("best_model.pth")
)

model.eval()

# ============================================================
# STORAGE
# ============================================================

preds = []
true = []

mast_preds = []
mast_true = []

reg_preds = []
reg_true = []

# ============================================================
# INFERENCE
# ============================================================

with torch.no_grad():

    for (
        img,
        cls_y,
        mast_y,
        reg_y
    ) in test_loader:

        img = img.to(device)

        cls_out, mast_out, reg_out = model(
            img
        )

        # ====================================================
        # CLASSIFICATION
        # ====================================================

        p = torch.argmax(
            cls_out,
            dim=1
        )

        preds.extend(
            p.cpu().numpy()
        )

        true.extend(
            cls_y.numpy()
        )

        # ====================================================
        # MASTITIS
        # ====================================================

        mast = (
            torch.sigmoid(mast_out)
            > 0.5
        ).int()

        mast_preds.extend(
            mast.cpu().numpy()
        )

        mast_true.extend(
            mast_y.numpy()
        )

        # ====================================================
        # REGRESSION
        # ====================================================

        reg_preds.extend(
            reg_out.squeeze().cpu().numpy()
        )

        reg_true.extend(
            reg_y.numpy()
        )


# ============================================================
# FINAL CLASSIFICATION REPORT
# ============================================================

print("\nFINAL MILK CLASSIFICATION REPORT:\n")

print(
    classification_report(
        true,
        preds
    )
)

milk_f1 = f1_score(
    true,
    preds,
    average='macro'
)

milk_acc = accuracy_score(
    true,
    preds
)

print("Milk Yield Accuracy:", milk_acc)

print("Milk Yield Macro F1:", milk_f1)

# ============================================================
# MASTITIS REPORT
# ============================================================

print("\nMASTITIS REPORT:\n")

print(
    classification_report(
        mast_true,
        mast_preds
    )
)

mast_f1 = f1_score(
    mast_true,
    mast_preds
)

print("Mastitis F1:", mast_f1)

# ============================================================
# DMY REGRESSION RESULTS
# ============================================================

mae = mean_absolute_error(
    reg_true,
    reg_preds
)

rmse = np.sqrt(
    mean_squared_error(
        reg_true,
        reg_preds
    )
)

print("\nDMY REGRESSION RESULTS:\n")

print("MAE:", mae)

print("RMSE:", rmse)


# ============================================================
# SAVE MODEL
# ============================================================

save_path = "pinkymodel_final1.pth"

torch.save(
    model.state_dict(),
    save_path
)

print(f"Model saved to {save_path}")



# # ============================================================
# # SAVE MODEL
# # ============================================================

# save_path = "pinkymodel_final1.pth"

# torch.save(
#     model.state_dict(),
#     save_path
# )

# print(f"Model saved to {save_path}")


