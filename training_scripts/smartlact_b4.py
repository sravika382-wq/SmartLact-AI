# ============================================================
# ULTRA-OPTIMIZED 5-CLASS MILK YIELD CLASSIFICATION
# FAST-CONVERGENCE VERSION - LOCAL PC PORT
# ============================================================

import os
import glob
import cv2
import random
import numpy as np
import pandas as pd
from PIL import Image

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
from torchvision.models import efficientnet_b4, EfficientNet_B4_Weights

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
from tqdm import tqdm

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
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print("Using device:", device)

# ============================================================
# LOCAL PATHS (relative to this script's location inside DairySonogram/)
# ============================================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, "..", "..", "project", "milk_yield_labels.csv")
IMAGE_ROOT = os.path.join(BASE_DIR, "..", "..", "B-mode_sonograms_bovine_mammary_gland")

# ============================================================
# LOAD CSV
# ============================================================
df = pd.read_csv(CSV_PATH)
df['DMY'] = pd.to_numeric(df['DMY'], errors='coerce')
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
    folder = os.path.join(IMAGE_ROOT, cow)
    pattern = os.path.join(folder, f"{cow}_{tp}_*.png")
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
class4_df = img_df[img_df['label'] == 4]
oversampled_class4 = class4_df.sample(
    n=500,
    replace=True,
    random_state=SEED
)
img_df = pd.concat([img_df, oversampled_class4])
img_df = img_df.sample(frac=1, random_state=SEED).reset_index(drop=True)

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
    A.Resize(400, 400),
    A.RandomCrop(width=380, height=380),
    A.HorizontalFlip(p=0.5),
    A.VerticalFlip(p=0.2),
    A.Rotate(limit=10, p=0.5),
    A.RandomBrightnessContrast(
        brightness_limit=0.1,
        contrast_limit=0.1,
        p=0.5
    ),
    A.GaussianBlur(blur_limit=(3, 3), p=0.2),
    A.CoarseDropout(
        num_holes_range=(1, 2),
        hole_height_range=(20, 40),
        hole_width_range=(20, 40),
        p=0.3
    ),
    A.Normalize(
        mean=(0.485, 0.456, 0.406),
        std=(0.229, 0.224, 0.225)
    ),
    ToTensorV2()
])

test_tfms = A.Compose([
    A.Resize(380, 380),
    A.Normalize(
        mean=(0.485, 0.456, 0.406),
        std=(0.229, 0.224, 0.225)
    ),
    ToTensorV2()
])

# ============================================================
# DATASET
# ============================================================
class CowDataset(Dataset):
    def __init__(self, dataframe, transform=None):
        self.df = dataframe.reset_index(drop=True)
        self.transform = transform

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        row = self.df.iloc[idx]
        image = cv2.imread(row['path'])
        if image is None:
            raise ValueError(f"Cannot read image: {row['path']}")
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        if self.transform:
            image = self.transform(image=image)['image']
        label = int(row['label'])
        return image, label

# ============================================================
# BALANCED SAMPLER
# ============================================================
class_counts = train_df['label'].value_counts().sort_index()
weights = 1. / class_counts
sample_weights = train_df['label'].map(weights).values
sampler = WeightedRandomSampler(
    sample_weights,
    num_samples=len(sample_weights),
    replacement=True
)

# ============================================================
# MIXUP
# ============================================================
def mixup_data(x, y, alpha=0.4):
    lam = np.random.beta(alpha, alpha)
    batch_size = x.size()[0]
    index = torch.randperm(batch_size).to(device)
    mixed_x = lam * x + (1 - lam) * x[index]
    y_a, y_b = y, y[index]
    return mixed_x, y_a, y_b, lam

# ============================================================
# FOCAL LOSS
# ============================================================
class FocalLoss(nn.Module):
    def __init__(self, alpha=None, gamma=2):
        super().__init__()
        self.alpha = alpha
        self.gamma = gamma

    def forward(self, inputs, targets):
        ce_loss = nn.CrossEntropyLoss(
            weight=self.alpha,
            reduction='none',
            label_smoothing=0.1
        )(inputs, targets)
        pt = torch.exp(-ce_loss)
        loss = ((1 - pt) ** self.gamma) * ce_loss
        return loss.mean()

# ============================================================
# CLASS WEIGHTS
# ============================================================
class_weights = torch.tensor([1.5, 1.4, 1.2, 1.0, 3.5]).float().to(device)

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
            nn.Linear(in_features, 512),
            nn.BatchNorm1d(512),
            nn.SiLU(),
            nn.Dropout(0.4),
            nn.Linear(512, 256),
            nn.BatchNorm1d(256),
            nn.SiLU(),
            nn.Dropout(0.3),
            nn.Linear(256, 5)
        )

    def forward(self, x):
        return self.backbone(x)

# ============================================================
# MAIN TRAINING block
# ============================================================
if __name__ == '__main__':
    # Initialize model
    model = MilkNet().to(device)
    print("\nModel Ready!")

    # Loss / Optimizer
    criterion = FocalLoss(alpha=class_weights, gamma=2)
    optimizer = optim.AdamW(model.parameters(), lr=24e-4, weight_decay=1e-4)
    EPOCHS = 30

    # DataLoaders — batch_size=8 to avoid GPU OOM when backbone unfreezes
    train_loader = DataLoader(
        CowDataset(train_df, train_tfms),
        batch_size=8,
        sampler=sampler,
        num_workers=0,
        pin_memory=True,
        drop_last=True
    )
    test_loader = DataLoader(
        CowDataset(test_df, test_tfms),
        batch_size=8,
        shuffle=False,
        num_workers=0,
        pin_memory=True
    )

    print("\nTrain Batches:", len(train_loader))
    print("Test Batches :", len(test_loader))

    scheduler = optim.lr_scheduler.OneCycleLR(
        optimizer,
        max_lr=16e-4,
        epochs=EPOCHS,
        steps_per_epoch=len(train_loader)
    )

    best_f1 = 0

    print("\nSTART TRAINING\n")
    for epoch in range(EPOCHS):
        # Gradual Unfreezing
        if epoch == 3:
            print("\nUNFREEZING LAST BLOCK...\n")
            for param in model.backbone.features[-2:].parameters():
                param.requires_grad = True
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

        if epoch == 7:
            print("\nUNFREEZING FULL BACKBONE...\n")
            for param in model.backbone.features.parameters():
                param.requires_grad = True
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

        # Train
        model.train()
        running_loss = 0
        train_preds = []
        train_true = []

        for images, labels in tqdm(train_loader, desc=f"Epoch {epoch+1}/{EPOCHS} [Train]", leave=False):
            images = images.to(device)
            labels = labels.to(device)
            optimizer.zero_grad()

            if random.random() < 0.5:
                images, y_a, y_b, lam = mixup_data(images, labels)
                outputs = model(images)
                loss = (
                    lam * criterion(outputs, y_a) +
                    (1 - lam) * criterion(outputs, y_b)
                )
            else:
                outputs = model(images)
                loss = criterion(outputs, labels)

            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()

            running_loss += loss.item() * images.size(0)
            preds = torch.argmax(outputs, dim=1)
            train_preds.extend(preds.detach().cpu().numpy())
            train_true.extend(labels.detach().cpu().numpy())

        # Metrics
        avg_loss = running_loss / len(train_loader.dataset)
        train_acc = accuracy_score(train_true, train_preds)
        train_f1 = f1_score(train_true, train_preds, average='macro')

        # Validation
        model.eval()
        val_preds = []
        val_true = []

        with torch.no_grad():
            for images, labels in tqdm(test_loader, desc=f"Epoch {epoch+1}/{EPOCHS} [Val]", leave=False):
                images = images.to(device)
                logits = model(images)
                preds = torch.argmax(logits, dim=1)
                val_preds.extend(preds.cpu().numpy())
                val_true.extend(labels.numpy())

        val_acc = accuracy_score(val_true, val_preds)
        val_f1 = f1_score(val_true, val_preds, average='macro')

        current_lr = optimizer.param_groups[0]['lr']
        print(f"\nEpoch {epoch+1}/{EPOCHS}")
        print(f"LR        : {current_lr:.6f}")
        print(f"Loss      : {avg_loss:.4f}")
        print(f"Train Acc : {train_acc:.4f}")
        print(f"Train F1  : {train_f1:.4f}")
        print(f"Val Acc   : {val_acc:.4f}")
        print(f"Val F1    : {val_f1:.4f}")

        # Save Best
        if val_f1 > best_f1:
            best_f1 = val_f1
            save_path = os.path.join(BASE_DIR, "..", "backend", "model", "model.pth")
            torch.save(model.state_dict(), save_path)
            print(f"BEST MODEL SAVED -> {save_path}")

    # Save Final
    final_path = os.path.join(BASE_DIR, "..", "backend", "model", "last_milk_model_b4.pth")
    torch.save(model.state_dict(), final_path)
    print(f"\nFINAL MODEL SAVED -> {final_path}")

    # Load Best Model for Final Test
    print("\nLOADING BEST MODEL...\n")
    best_path = os.path.join(BASE_DIR, "..", "backend", "model", "model.pth")
    model.load_state_dict(torch.load(best_path))

    model.eval()
    all_preds = []
    all_true = []
    with torch.no_grad():
        for images, labels in test_loader:
            images = images.to(device)
            logits = model(images)
            preds = torch.argmax(logits, dim=1)
            all_preds.extend(preds.cpu().numpy())
            all_true.extend(labels.numpy())

    final_acc = accuracy_score(all_true, all_preds)
    final_f1 = f1_score(all_true, all_preds, average='macro')

    print("\n" + "="*60)
    print("FINAL RESULTS")
    print("="*60)
    print(f"\nAccuracy : {final_acc:.4f}")
    print(f"Macro F1 : {final_f1:.4f}")
    print("\nClassification Report:\n")
    print(classification_report(all_true, all_preds, zero_division=0))

    # Confusion Matrix (Save to File)
    cm = confusion_matrix(all_true, all_preds)
    plt.figure(figsize=(8,6))
    sns.heatmap(cm, annot=True, fmt='d', cmap='Blues')
    plt.title("Confusion Matrix (EfficientNet-B4)")
    plt.xlabel("Predicted")
    plt.ylabel("True")
    plt.savefig("confusion_matrix_b4.png", dpi=150)
    print("Confusion matrix saved to confusion_matrix_b4.png")
