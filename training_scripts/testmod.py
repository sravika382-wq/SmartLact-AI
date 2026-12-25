# -*- coding: utf-8 -*-
"""testmod.py - Bovine Mammary Sonogram CNN Training (Per-Image Labeling)"""

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
import pandas as pd
import numpy as np
from PIL import Image
import os
import shutil
import glob
from sklearn.model_selection import train_test_split, GroupShuffleSplit
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import confusion_matrix, classification_report
import warnings
warnings.filterwarnings('ignore')
from tqdm import tqdm

print("Packages ready!")

# =============================================================================
# CELL 1: Load & Clean CSV Data
# =============================================================================
DMY_CSV_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "project", "milk_yield_labels.csv"))
IMAGES_FOLDER = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "B-mode_sonograms_bovine_mammary_gland"))
DATA_FOLDER = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data"))

df = pd.read_csv(DMY_CSV_PATH)
print(f"Raw dataset: {len(df)} rows")
print(df.head())

# Clean DMY column
df['DMY'] = df['DMY'].astype(str).str.replace(',', '').str.replace('-', '').str.strip()
df['DMY'] = pd.to_numeric(df['DMY'], errors='coerce')
# NaN DMY = dry period (cow not milked) -> fill with 0 instead of dropping
nan_count = df['DMY'].isna().sum()
df['DMY'] = df['DMY'].fillna(0.0)
# Also drop any rows with missing Cow ID
df = df.dropna(subset=['Cow'])
# Remove any duplicate rows
df = df.drop_duplicates(subset=['Cow'])
print(f"\nCleaned dataset: {len(df)} rows ({nan_count} NaN DMY filled with 0)")
print(f"DMY range: {df['DMY'].min():.1f}-{df['DMY'].max():.1f}")

# Extract cow base ID and timepoint from Cow column (e.g., "2121_10" -> cow=2121, tp=10)
df['CowBase'] = df['Cow'].astype(str).str.split('_').str[0]
df['TimePoint'] = df['Cow'].astype(str).str.split('_').str[1].astype(int)

# =============================================================================
# CELL 2: Create 5-Class Labels (Per-Image, NOT Per-Cow!)
# =============================================================================
# IMPORTANT: Using 4 classes for better alignment with backend predictions
#
# Class 0: Dry Period (DMY = 0)
# Class 1: Peri-partum (0 < DMY <= 25)
# Class 2: Late Lactation (25 < DMY <= 40)
# Class 3: Peak Lactation (DMY > 40)

bins = [-0.1, 0, 25, 40, df['DMY'].max() + 0.1]
label_names = ['Dry Period', 'Peri-partum', 'Late Lactation', 'Peak Lactation']
df['label'] = pd.cut(df['DMY'], bins=bins, labels=[0, 1, 2, 3], right=True).astype(int)

print(f"\n5-Class labels per timepoint:")
for i, name in enumerate(label_names):
    count = (df['label'] == i).sum()
    print(f"  Class {i} ({name}): {count} timepoints")

# =============================================================================
# CELL 3: Build Per-Image Dataset with Individual Labels
# =============================================================================
# Each image is named: {cow}_{timepoint}_{quarter}_{view}.png
# e.g., 2121_10_A_1.png -> Cow 2121, timepoint 10, quarter A, view 1
# We match each image to its timepoint's DMY-based label

print("\nBuilding per-image label mapping...")

image_records = []  # List of (image_path, label, cow_base)

for _, row in df.iterrows():
    cow_base = row['CowBase']
    tp = row['TimePoint']
    label = row['label']
    
    cow_folder = os.path.join(IMAGES_FOLDER, cow_base)
    if not os.path.exists(cow_folder):
        continue
    
    # Find all images for this specific timepoint
    # Image naming: {cow}_{tp}_{quarter}_{view}.png
    pattern_png = os.path.join(cow_folder, f"{cow_base}_{tp}_*.png")
    pattern_jpg = os.path.join(cow_folder, f"{cow_base}_{tp}_*.jpg")
    matched_images = glob.glob(pattern_png) + glob.glob(pattern_jpg)
    
    for img_path in matched_images:
        image_records.append({
            'path': img_path,
            'label': label,
            'cow': cow_base,
            'timepoint': tp
        })

img_df = pd.DataFrame(image_records)
print(f"Total labeled images: {len(img_df)}")
print(f"Per-class image counts:")
for i, name in enumerate(label_names):
    count = (img_df['label'] == i).sum()
    print(f"  Class {i} ({name}): {count} images")

# =============================================================================
# CELL 4: Split by COW (GroupShuffleSplit) with 70/15/15 ratio
# =============================================================================
print("\nSplitting data by cow (70/15/15)...")

cow_ids = img_df['cow'].unique()
print(f"Total unique cows: {len(cow_ids)}")

# Use GroupShuffleSplit to split by cow
# First split: 70% train, 30% temp
gss1 = GroupShuffleSplit(n_splits=1, test_size=0.3, random_state=42)
train_idx, temp_idx = next(gss1.split(img_df, groups=img_df['cow']))

train_df = img_df.iloc[train_idx]
temp_df = img_df.iloc[temp_idx]

# Second split: 50/50 of temp -> 15% val, 15% test
gss2 = GroupShuffleSplit(n_splits=1, test_size=0.5, random_state=42)
val_idx, test_idx = next(gss2.split(temp_df, groups=temp_df['cow']))

val_df = temp_df.iloc[val_idx]
test_df = temp_df.iloc[test_idx]

print(f"\nTRAIN: {len(train_df)} images from {train_df['cow'].nunique()} cows")
for i, name in enumerate(label_names):
    print(f"  Class {i} ({name}): {(train_df['label'] == i).sum()}")

print(f"\nVAL: {len(val_df)} images from {val_df['cow'].nunique()} cows")
for i, name in enumerate(label_names):
    print(f"  Class {i} ({name}): {(val_df['label'] == i).sum()}")

print(f"\nTEST: {len(test_df)} images from {test_df['cow'].nunique()} cows")
for i, name in enumerate(label_names):
    print(f"  Class {i} ({name}): {(test_df['label'] == i).sum()}")

# Verify no cow leakage
train_cows = set(train_df['cow'].unique())
val_cows = set(val_df['cow'].unique())
test_cows = set(test_df['cow'].unique())
assert train_cows.isdisjoint(val_cows), "LEAKAGE: train/val share cows!"
assert train_cows.isdisjoint(test_cows), "LEAKAGE: train/test share cows!"
assert val_cows.isdisjoint(test_cows), "LEAKAGE: val/test share cows!"
print(f"\nNo data leakage! Train cows: {sorted(train_cows)}")
print(f"Val cows: {sorted(val_cows)}")
print(f"Test cows: {sorted(test_cows)}")

# =============================================================================
# CELL 5: Custom Dataset (reads directly from image paths, no file copying)
# =============================================================================
class SonogramDataset(Dataset):
    def __init__(self, dataframe, transform=None):
        self.paths = dataframe['path'].tolist()
        self.labels = dataframe['label'].tolist()
        self.transform = transform
    
    def __len__(self):
        return len(self.paths)
    
    def __getitem__(self, idx):
        image = Image.open(self.paths[idx]).convert('RGB')
        label = self.labels[idx]
        if self.transform:
            image = self.transform(image)
        return image, label

# =============================================================================
# CELL 6: Transforms & DataLoaders
# =============================================================================
# Stronger augmentation to fight overfitting with small dataset
train_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.RandomHorizontalFlip(p=0.5),
    transforms.RandomVerticalFlip(p=0.3),
    transforms.RandomRotation(degrees=20),
    transforms.RandomAffine(degrees=0, translate=(0.1, 0.1), scale=(0.9, 1.1)),
    transforms.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.2),
    transforms.RandomGrayscale(p=0.1),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])

test_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])

train_dataset = SonogramDataset(train_df, transform=train_transform)
val_dataset = SonogramDataset(val_df, transform=test_transform)
test_dataset = SonogramDataset(test_df, transform=test_transform)

batch_size = 32
train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, num_workers=0)
val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=0)
test_loader = DataLoader(test_dataset, batch_size=batch_size, shuffle=False, num_workers=0)

print(f"\nDataLoaders ready!")
print(f"  Train: {len(train_dataset):,d} images ({len(train_loader)} batches)")
print(f"  Val:   {len(val_dataset):,d} images ({len(val_loader)} batches)")
print(f"  Test:  {len(test_dataset):,d} images ({len(test_loader)} batches)")

# =============================================================================
# CELL 7: Model - Pretrained ResNet18 with Frozen Early Layers
# =============================================================================
from torchvision.models import resnet18, ResNet18_Weights

NUM_CLASSES = 4
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

model = resnet18(weights=ResNet18_Weights.DEFAULT)

# Freeze early layers (conv1 through layer2) to prevent overfitting
# Only train layer3, layer4, and fc
for name, param in model.named_parameters():
    if 'layer3' not in name and 'layer4' not in name and 'fc' not in name:
        param.requires_grad = False

# Replace final classifier
num_ftrs = model.fc.in_features
model.fc = nn.Sequential(
    nn.Dropout(0.5),
    nn.Linear(num_ftrs, NUM_CLASSES)
)
model = model.to(device)

trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
total = sum(p.numel() for p in model.parameters())
print(f"\nResNet18 ready! {total:,} total params, {trainable:,} trainable")
print(f"Device: {device}")

# =============================================================================
# CELL 8: Training Setup
# =============================================================================
# Class weights for imbalanced data
counts = np.bincount(train_dataset.labels, minlength=NUM_CLASSES)
weights = [1.0 / c if c > 0 else 0.0 for c in counts]
total_w = sum(weights)
weights = [w / total_w * NUM_CLASSES for w in weights]
class_weights = torch.tensor(weights, dtype=torch.float).to(device)
print(f"\nClass weights: {[f'{w:.2f}' for w in weights]}")

criterion = nn.CrossEntropyLoss(weight=class_weights)
optimizer = optim.Adam(filter(lambda p: p.requires_grad, model.parameters()), 
                       lr=0.0001, weight_decay=1e-3)
scheduler = optim.lr_scheduler.ReduceLROnPlateau(optimizer, patience=5, factor=0.5, min_lr=1e-6)

# Training history
train_losses, val_losses = [], []
train_accs, val_accs = [], []
best_val_acc = 0.0
patience_counter = 0
PATIENCE = 10  # Early stopping patience
NUM_EPOCHS = 30
MODEL_SAVE_PATH = 'cow_sonogram_resnet18_v3.pth'

# =============================================================================
# CELL 9: Training Loop with Early Stopping
# =============================================================================
print(f"\nTRAINING STARTED ({NUM_EPOCHS} max epochs, early stop patience={PATIENCE})...\n")

for epoch in range(NUM_EPOCHS):
    # Training phase
    model.train()
    running_loss, correct, total = 0.0, 0, 0
    
    pbar = tqdm(train_loader, desc=f"Epoch {epoch+1}/{NUM_EPOCHS} [Train]")
    for images, labels in pbar:
        images, labels = images.to(device), labels.to(device)
        
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        
        running_loss += loss.item()
        _, predicted = torch.max(outputs, 1)
        total += labels.size(0)
        correct += (predicted == labels).sum().item()
        
        batch_count = total // labels.size(0)
        pbar.set_postfix({
            'loss': f'{running_loss/batch_count:.4f}', 
            'acc': f'{100*correct/total:.1f}%'
        })
    
    train_loss = running_loss / len(train_loader)
    train_acc = 100 * correct / total
    train_losses.append(train_loss)
    train_accs.append(train_acc)
    
    # Validation phase
    model.eval()
    val_loss, val_correct, val_total = 0.0, 0, 0
    
    with torch.no_grad():
        vbar = tqdm(val_loader, desc=f"Epoch {epoch+1}/{NUM_EPOCHS} [Val]")
        for images, labels in vbar:
            images, labels = images.to(device), labels.to(device)
            outputs = model(images)
            loss = criterion(outputs, labels)
            val_loss += loss.item()
            _, predicted = torch.max(outputs, 1)
            val_total += labels.size(0)
            val_correct += (predicted == labels).sum().item()
            
            batch_count = val_total // labels.size(0)
            vbar.set_postfix({
                'loss': f'{val_loss/batch_count:.4f}', 
                'acc': f'{100*val_correct/val_total:.1f}%'
            })
    
    val_loss = val_loss / len(val_loader)
    val_acc = 100 * val_correct / val_total
    val_losses.append(val_loss)
    val_accs.append(val_acc)
    
    scheduler.step(val_loss)
    
    # Save best model + early stopping
    if val_acc > best_val_acc:
        best_val_acc = val_acc
        patience_counter = 0
        torch.save(model.state_dict(), MODEL_SAVE_PATH)
        print(f"Epoch {epoch+1}/{NUM_EPOCHS} | Train: {train_acc:.1f}% (loss={train_loss:.4f}) | Val: {val_acc:.1f}% (loss={val_loss:.4f}) | LR: {optimizer.param_groups[0]['lr']:.6f} ** BEST **")
    else:
        patience_counter += 1
        print(f"Epoch {epoch+1}/{NUM_EPOCHS} | Train: {train_acc:.1f}% (loss={train_loss:.4f}) | Val: {val_acc:.1f}% (loss={val_loss:.4f}) | LR: {optimizer.param_groups[0]['lr']:.6f} (patience {patience_counter}/{PATIENCE})")
    
    if patience_counter >= PATIENCE:
        print(f"\nEarly stopping at epoch {epoch+1}!")
        break

print(f"\nTraining complete!")
print(f"Best Val Accuracy: {best_val_acc:.1f}%")
print(f"Model saved to: {MODEL_SAVE_PATH}")

# =============================================================================
# CELL 10: Test Set Evaluation
# =============================================================================
# Load best model
model.load_state_dict(torch.load(MODEL_SAVE_PATH, weights_only=True))
model.eval()

all_preds = []
all_labels = []
test_loss = 0.0

with torch.no_grad():
    for images, labels in tqdm(test_loader, desc="Testing"):
        images, labels = images.to(device), labels.to(device)
        outputs = model(images)
        loss = criterion(outputs, labels)
        test_loss += loss.item()
        _, predicted = torch.max(outputs, 1)
        all_preds.extend(predicted.cpu().numpy())
        all_labels.extend(labels.cpu().numpy())

test_acc = 100 * sum(np.array(all_preds) == np.array(all_labels)) / len(all_labels)
test_loss_avg = test_loss / len(test_loader)

print(f"\n{'='*50}")
print(f"FINAL TEST RESULTS")
print(f"{'='*50}")
print(f"  Test Accuracy: {test_acc:.1f}%")
print(f"  Test Loss: {test_loss_avg:.4f}")

# Classification report
unique_labels = sorted(np.unique(np.concatenate([all_labels, all_preds])))
target_names = [label_names[i] for i in unique_labels]

print(f"\nClassification Report:")
print(classification_report(all_labels, all_preds, 
                          target_names=target_names, 
                          labels=unique_labels, 
                          zero_division=0))

# Confusion Matrix
cm = confusion_matrix(all_labels, all_preds, labels=list(range(NUM_CLASSES)))
plt.figure(figsize=(8, 6))
sns.heatmap(cm, annot=True, fmt='d', cmap='Blues',
            xticklabels=label_names,
            yticklabels=label_names)
plt.title(f'Confusion Matrix\nTest Accuracy: {test_acc:.1f}%')
plt.ylabel('True Label')
plt.xlabel('Predicted Label')
plt.tight_layout()
plt.savefig('confusion_matrix.png', dpi=150)
print("Confusion matrix saved to confusion_matrix.png")

print(f"\nTEST COMPLETE! Final Test Accuracy: {test_acc:.1f}%")
