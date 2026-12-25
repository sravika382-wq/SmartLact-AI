# -*- coding: utf-8 -*-
"""
testmod_v4.py
=============
Bovine Mammary Sonogram CNN — 5-Class Classification (Maximum Performance)
Backbone     : ResNet-34
Primary metric: Macro F1-score

Dairy industry global DMY thresholds (IDF / FAO standard):
  Class 0  Dry Period      DMY = 0               Mammary gland at rest
  Class 1  Fresh Cow       0  < DMY <= 15        0-14 DIM, colostrum / milk onset
  Class 2  Peri-partum     15 < DMY <= 25        Transition, high metabolic risk
  Class 3  Late Lactation  25 < DMY <= 40        Declining yield, body-condition recovery
  Class 4  Peak Lactation  DMY > 40              4-8 wk post-calving, max yield

New techniques vs v3 to boost accuracy on rare Class 1 (Fresh Cow):
  * ResNet-34 backbone         (21M params, better size for data than ResNet-50)
  * Class 1 Oversampling       (8x duplication in training set)
  * Class-Aware Augmentation   (Heavier augmentation specifically for Class 1)
  * Boosted Focal Loss & Sampler weights for Class 1
  * 4-pass TTA                 (Faster and sufficient)
  * CosineAnnealingWarmRestarts
"""

import torch
import torch.nn as nn
import torch.optim as optim
import torch.nn.functional as F
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
from torch.amp import GradScaler, autocast
from torchvision import transforms
from torchvision.models import resnet34, ResNet34_Weights

import pandas as pd
import numpy as np
from PIL import Image
import cv2
import os, glob, random, warnings
import heapq
warnings.filterwarnings('ignore')

from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import (
    f1_score, classification_report,
    confusion_matrix, accuracy_score
)
import matplotlib.pyplot as plt
import seaborn as sns
from tqdm import tqdm

# ─────────────────────────────────────────────────────────────────────────────
# 0.  REPRODUCIBILITY
# ─────────────────────────────────────────────────────────────────────────────
SEED = 42
random.seed(SEED);  np.random.seed(SEED)
torch.manual_seed(SEED);  torch.cuda.manual_seed_all(SEED)
torch.backends.cudnn.deterministic = True
torch.backends.cudnn.benchmark     = False

# Global CLAHE object (reused across all images — avoids per-image recreation)
GLOBAL_CLAHE = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))

print("=" * 65)
print("  SMARTLACT AI  —  5-Class Sonogram Classifier (v4 · ResNet-34)")
print("  Primary metric : Macro F1-score")
print("=" * 65)

# ─────────────────────────────────────────────────────────────────────────────
# 1.  PATHS  (edit to match your environment)
# ─────────────────────────────────────────────────────────────────────────────
DMY_CSV_PATH  = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "project", "milk_yield_labels.csv"))
IMAGES_FOLDER = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "B-mode_sonograms_bovine_mammary_gland"))
CKPT_PREFIX   = 'smartlact_v4'

# ─────────────────────────────────────────────────────────────────────────────
# 2.  LOAD & CLEAN CSV
# ─────────────────────────────────────────────────────────────────────────────
df = pd.read_csv(DMY_CSV_PATH)
print(f"\nRaw dataset  : {len(df)} rows")

df['DMY'] = (
    df['DMY'].astype(str)
    .str.replace(',', '', regex=False)
    .str.replace('-', '', regex=False)
    .str.strip()
)
df['DMY'] = pd.to_numeric(df['DMY'], errors='coerce')
nan_count  = df['DMY'].isna().sum()
df['DMY']  = df['DMY'].fillna(0.0)
df         = df.dropna(subset=['Cow'])
df         = df.drop_duplicates(subset=['Cow'])

df['CowBase']   = df['Cow'].astype(str).str.split('_').str[0]
df['TimePoint'] = df['Cow'].astype(str).str.split('_').str[1].astype(int)

print(f"Cleaned      : {len(df)} rows  ({nan_count} NaN DMY filled with 0)")
print(f"DMY range    : {df['DMY'].min():.1f} – {df['DMY'].max():.1f}  kg/day")

# ─────────────────────────────────────────────────────────────────────────────
# 3.  5-CLASS LABELLING  (IDF / FAO global dairy standards)
# ─────────────────────────────────────────────────────────────────────────────
NUM_CLASSES = 5
LABEL_NAMES = [
    'Dry Period',       # 0
    'Fresh Cow',        # 1
    'Peri-partum',      # 2
    'Late Lactation',   # 3
    'Peak Lactation',   # 4
]

bins   = [-0.001, 0.0, 15.0, 25.0, 40.0, df['DMY'].max() + 0.1]
labels = [0, 1, 2, 3, 4]
df['label'] = pd.cut(df['DMY'], bins=bins, labels=labels, right=True).astype(int)

print("\n5-Class label distribution (timepoints):")
for i, name in enumerate(LABEL_NAMES):
    n   = (df['label'] == i).sum()
    bar = '█' * n
    print(f"  [{i}] {name:<18}  {n:>4}  {bar}")

# ─────────────────────────────────────────────────────────────────────────────
# 4.  BUILD PER-IMAGE DATAFRAME
# ─────────────────────────────────────────────────────────────────────────────
print("\nBuilding per-image label mapping …")

records = []
for _, row in df.iterrows():
    cow_base = row['CowBase']
    tp       = row['TimePoint']
    label    = row['label']
    folder   = os.path.join(IMAGES_FOLDER, cow_base)
    if not os.path.exists(folder):
        continue
    for ext in ('*.png', '*.jpg', '*.jpeg'):
        pattern = os.path.join(folder, f"{cow_base}_{tp}_*{ext[1:]}")
        for img_path in glob.glob(pattern):
            records.append({'path': img_path, 'label': label,
                            'cow': cow_base, 'timepoint': tp})

img_df = pd.DataFrame(records).drop_duplicates(subset=['path'])
print(f"Total labeled images : {len(img_df)}")
print("Per-class image counts:")
for i, name in enumerate(LABEL_NAMES):
    n = (img_df['label'] == i).sum()
    print(f"  [{i}] {name:<18}  {n:>5} images")

# ─────────────────────────────────────────────────────────────────────────────
# 5.  COW-LEVEL SPLIT  —  GroupShuffleSplit, zero leakage  (70/15/15)
# ─────────────────────────────────────────────────────────────────────────────
print("\nSplitting by COW ID (70 / 15 / 15) …")

gss1 = GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=SEED)
train_idx, temp_idx = next(gss1.split(img_df, groups=img_df['cow']))
train_df = img_df.iloc[train_idx].reset_index(drop=True)
temp_df  = img_df.iloc[temp_idx].reset_index(drop=True)

gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=SEED)
val_idx, test_idx = next(gss2.split(temp_df, groups=temp_df['cow']))
val_df  = temp_df.iloc[val_idx].reset_index(drop=True)
test_df = temp_df.iloc[test_idx].reset_index(drop=True)

# NOTE: Class 1 oversampling now handled entirely via WeightedRandomSampler
# (removed DataFrame duplication — saves memory, same effect)

# Verify zero leakage
tc = set(train_df['cow']); vc = set(val_df['cow']); ec = set(test_df['cow'])
assert tc.isdisjoint(vc) and tc.isdisjoint(ec) and vc.isdisjoint(ec), \
    "COW LEAKAGE DETECTED!"

for split_name, sdf in [('TRAIN', train_df), ('VAL', val_df), ('TEST', test_df)]:
    print(f"\n  {split_name}: {len(sdf):>5} images | {sdf['cow'].nunique()} cows")
    for i, name in enumerate(LABEL_NAMES):
        n = (sdf['label'] == i).sum()
        print(f"    [{i}] {name:<18} {n:>4}")
print("\n  No cow leakage confirmed ✓")

# ─────────────────────────────────────────────────────────────────────────────
# 6.  CLAHE PREPROCESSING HELPER
# ─────────────────────────────────────────────────────────────────────────────
def apply_clahe(pil_img: Image.Image) -> Image.Image:
    img_np   = np.array(pil_img.convert('L'))
    enhanced = GLOBAL_CLAHE.apply(img_np)           # reuse global object
    rgb      = cv2.cvtColor(enhanced, cv2.COLOR_GRAY2RGB)
    return Image.fromarray(rgb)

# In-memory image cache (avoids repeated disk I/O + CLAHE recomputation)
_IMG_CACHE = {}

# ─────────────────────────────────────────────────────────────────────────────
# 7.  TRANSFORMS (Class-Aware)
# ─────────────────────────────────────────────────────────────────────────────
MEAN = [0.485, 0.456, 0.406]
STD  = [0.229, 0.224, 0.225]

# Standard transform (classes 0,2,3,4)
train_transform_standard = transforms.Compose([
    transforms.Resize((256, 256)),
    transforms.RandomCrop(224),
    transforms.RandomHorizontalFlip(p=0.5),
    transforms.RandomVerticalFlip(p=0.3),
    transforms.RandomRotation(degrees=20),
    transforms.RandomAffine(degrees=0, translate=(0.10, 0.10), scale=(0.90, 1.10), shear=6),
    transforms.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.2, hue=0.04),
    transforms.RandomGrayscale(p=0.08),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
    transforms.RandomErasing(p=0.15, scale=(0.02, 0.15), ratio=(0.3, 3.3), value='random'),
])

# Heavy transform (class 1 Fresh Cow)
train_transform_heavy = transforms.Compose([
    transforms.Resize((270, 270)),
    transforms.RandomCrop(224),
    transforms.RandomHorizontalFlip(p=0.5),
    transforms.RandomVerticalFlip(p=0.5),
    transforms.RandomRotation(degrees=35),
    transforms.RandomAffine(degrees=0, translate=(0.15, 0.15), scale=(0.82, 1.18), shear=12),
    transforms.RandomPerspective(distortion_scale=0.15, p=0.3),
    transforms.ColorJitter(brightness=0.45, contrast=0.45, saturation=0.3, hue=0.06),
    transforms.RandomGrayscale(p=0.12),
    transforms.RandomApply([transforms.GaussianBlur(kernel_size=3, sigma=(0.1, 2.0))], p=0.20),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
    transforms.RandomErasing(p=0.25, scale=(0.02, 0.18), ratio=(0.3, 3.3), value='random'),
])

val_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])

def _make_tta(size, hflip=False, vflip=False):
    ops = [transforms.Resize((size, size))]
    if size > 224:
        ops.append(transforms.CenterCrop(224))
    if hflip:
        ops.append(transforms.RandomHorizontalFlip(p=1.0))
    if vflip:
        ops.append(transforms.RandomVerticalFlip(p=1.0))
    ops += [transforms.ToTensor(), transforms.Normalize(MEAN, STD)]
    return transforms.Compose(ops)

tta_transforms = [
    _make_tta(224, False, False),
    _make_tta(224, True,  False),
    _make_tta(224, False, True),
    _make_tta(224, True,  True),
]

# ─────────────────────────────────────────────────────────────────────────────
# 8.  DATASET CLASSES
# ─────────────────────────────────────────────────────────────────────────────
class SonogramDataset(Dataset):
    def __init__(self, dataframe, transform_standard=None, transform_heavy=None,
                 val_transform=None, use_clahe=True, is_train=True):
        self.paths      = dataframe['path'].tolist()
        self.labels     = dataframe['label'].tolist()
        self.transform_standard = transform_standard
        self.transform_heavy    = transform_heavy
        self.val_transform      = val_transform
        self.use_clahe  = use_clahe
        self.is_train   = is_train

    def __len__(self):
        return len(self.paths)

    def _load_img(self, idx):
        """Load image with in-memory caching."""
        path = self.paths[idx]
        if path in _IMG_CACHE:
            return _IMG_CACHE[path].copy()
        img = Image.open(path).convert('RGB')
        if self.use_clahe:
            img = apply_clahe(img)
        _IMG_CACHE[path] = img
        return img.copy()

    def __getitem__(self, idx):
        img = self._load_img(idx)
            
        if self.is_train:
            if self.labels[idx] == 1 and self.transform_heavy:
                img = self.transform_heavy(img)
            elif self.transform_standard:
                img = self.transform_standard(img)
        elif self.val_transform:
            img = self.val_transform(img)
            
        return img, self.labels[idx]

class TTADataset(Dataset):
    def __init__(self, dataframe, tta_transforms, use_clahe=True):
        self.paths      = dataframe['path'].tolist()
        self.labels     = dataframe['label'].tolist()
        self.tta_tfms   = tta_transforms
        self.use_clahe  = use_clahe

    def __len__(self):
        return len(self.paths)

    def __getitem__(self, idx):
        path = self.paths[idx]
        if path in _IMG_CACHE:
            img = _IMG_CACHE[path].copy()
        else:
            img = Image.open(path).convert('RGB')
            if self.use_clahe:
                img = apply_clahe(img)
            _IMG_CACHE[path] = img
            img = img.copy()
        views = torch.stack([t(img) for t in self.tta_tfms])
        return views, self.labels[idx]

# ─────────────────────────────────────────────────────────────────────────────
# 9.  DATALOADERS  +  WEIGHTED RANDOM SAMPLER
# ─────────────────────────────────────────────────────────────────────────────
train_dataset = SonogramDataset(train_df, transform_standard=train_transform_standard, transform_heavy=train_transform_heavy, is_train=True)
val_dataset   = SonogramDataset(val_df,   val_transform=val_transform, is_train=False)
test_dataset  = TTADataset(test_df, tta_transforms)

train_labels       = train_df['label'].values
class_counts       = np.bincount(train_labels, minlength=NUM_CLASSES)
class_w_sampler    = 1.0 / (class_counts + 1e-6)
class_w_sampler[1] *= 16.0  # 8x oversample × 2x extra = 16x effective boost for Class 1
sample_weights     = class_w_sampler[train_labels]
sampler = WeightedRandomSampler(
    weights     = torch.from_numpy(sample_weights).float(),
    num_samples = len(train_dataset),
    replacement = True
)

BATCH_SIZE   = 32
NUM_WORKERS  = 0
train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE,
                          sampler=sampler, num_workers=NUM_WORKERS,
                          pin_memory=True)
val_loader   = DataLoader(val_dataset,   batch_size=BATCH_SIZE,
                          shuffle=False,  num_workers=NUM_WORKERS,
                          pin_memory=True)
test_loader  = DataLoader(test_dataset,  batch_size=16,
                          shuffle=False,  num_workers=NUM_WORKERS,
                          pin_memory=True)

print(f"\nDataLoaders ready!")
print(f"  Train : {len(train_dataset):,} images  ({len(train_loader)} batches) — WeightedRandomSampler ON")
print(f"  Val   : {len(val_dataset):,} images  ({len(val_loader)} batches)")
print(f"  Test  : {len(test_dataset):,} images  ({len(test_loader)} batches) — 4-pass TTA ON")

# ─────────────────────────────────────────────────────────────────────────────
# 10.  MODEL  (ResNet-34)
# ─────────────────────────────────────────────────────────────────────────────
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
print(f"\nDevice : {device}")

def build_model():
    model = resnet34(weights=ResNet34_Weights.DEFAULT)

    # Freeze everything first
    for p in model.parameters():
        p.requires_grad = False

    # Unfreeze layer3, layer4, fc (Stage 1: head warmup)
    for name, p in model.named_parameters():
        if any(k in name for k in ('layer3', 'layer4', 'fc')):
            p.requires_grad = True

    num_ftrs = model.fc.in_features   # 512 for ResNet-34
    model.fc = nn.Sequential(
        nn.BatchNorm1d(num_ftrs),
        nn.Dropout(p=0.40),
        nn.Linear(num_ftrs, 256),
        nn.ReLU(inplace=True),
        nn.BatchNorm1d(256),
        nn.Dropout(p=0.25),
        nn.Linear(256, NUM_CLASSES)
    )
    return model.to(device)

model = build_model()

trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
total     = sum(p.numel() for p in model.parameters())
print(f"\nResNet-34 : {total:,} total params | {trainable:,} trainable (Stage 1)")
print("Frozen    : conv1, bn1, layer1, layer2")
print("Trainable : layer3, layer4, fc")
print("Head      : BN -> Dropout(0.4) -> Linear(512,256) -> ReLU -> BN -> Dropout(0.25) -> Linear(256,5)")

# ─────────────────────────────────────────────────────────────────────────────
# 11.  FOCAL LOSS
# ─────────────────────────────────────────────────────────────────────────────
class FocalLoss(nn.Module):
    def __init__(self, weight=None, gamma=2.5, label_smoothing=0.08):
        super().__init__()
        self.gamma           = gamma
        self.weight          = weight
        self.label_smoothing = label_smoothing

    def forward(self, inputs, targets):
        ce_loss = F.cross_entropy(
            inputs, targets,
            weight=self.weight,
            label_smoothing=self.label_smoothing,
            reduction='none'
        )
        pt  = torch.exp(-ce_loss)
        focal = (1 - pt) ** self.gamma * ce_loss
        return focal.mean()


counts   = np.bincount(train_labels, minlength=NUM_CLASSES).astype(float)
w        = counts.sum() / (NUM_CLASSES * (counts + 1e-6))
w_tensor = torch.tensor(w / w.sum() * NUM_CLASSES, dtype=torch.float).to(device)
w_tensor[1] *= 2.0  # EXTRA penalty for class 1
print(f"\nClass weights (loss): {[f'{x:.3f}' for x in w_tensor.cpu().numpy()]}")

criterion = FocalLoss(weight=w_tensor, gamma=2.5, label_smoothing=0.08)

# ─────────────────────────────────────────────────────────────────────────────
# 12.  TOP-K CHECKPOINT MANAGER
# ─────────────────────────────────────────────────────────────────────────────
class TopKCheckpoints:
    def __init__(self, k=3, prefix='smartlact_v4'):
        self.k      = k
        self.prefix = prefix
        self.heap   = []

    def update(self, model, f1, epoch):
        path = f"{self.prefix}_ckpt_ep{epoch:03d}_f1{f1:.4f}.pth"
        torch.save(model.state_dict(), path)
        if len(self.heap) < self.k:
            heapq.heappush(self.heap, (f1, epoch, path))
        else:
            if f1 > self.heap[0][0]:
                _, _, worst_path = heapq.heapreplace(self.heap, (f1, epoch, path))
                if os.path.exists(worst_path):
                    os.remove(worst_path)
            else:
                if os.path.exists(path):
                    os.remove(path)

    def get_paths(self):
        return [item[2] for item in self.heap]

    def best_f1(self):
        return max(item[0] for item in self.heap) if self.heap else 0.0

topk = TopKCheckpoints(k=3, prefix=CKPT_PREFIX)

# ─────────────────────────────────────────────────────────────────────────────
# 13.  TRAINING — STAGE 1  (head warmup, frozen backbone)
# ─────────────────────────────────────────────────────────────────────────────
WARMUP_EPOCHS  = 5
STAGE2_EPOCHS  = 40
PATIENCE       = 12

optimizer_s1 = optim.AdamW(
    filter(lambda p: p.requires_grad, model.parameters()),
    lr=3e-4, weight_decay=1e-3
)
scheduler_s1 = optim.lr_scheduler.CosineAnnealingLR(
    optimizer_s1, T_max=WARMUP_EPOCHS, eta_min=1e-6
)

train_losses, val_losses = [], []
train_f1s,    val_f1s    = [], []
best_val_f1  = 0.0

print(f"\n{'='*65}")
print(f"  STAGE 1 — Head warmup  ({WARMUP_EPOCHS} epochs, backbone frozen)")
print(f"{'='*65}\n")

# AMP scaler for mixed-precision training
scaler = GradScaler('cuda') if device.type == 'cuda' else None
USE_AMP = device.type == 'cuda'

def run_epoch(model, loader, criterion, optimizer=None, device='cpu', train=True):
    model.train() if train else model.eval()
    running_loss = 0.0
    epoch_preds, epoch_labels = [], []
    ctx = torch.enable_grad() if train else torch.no_grad()
    
    with ctx:
        pbar = tqdm(loader, desc=f"  [{'Train' if train else 'Val'}]", leave=False)
        for imgs, labels in pbar:
            imgs, labels = imgs.to(device, non_blocking=True), labels.to(device, non_blocking=True)
            if train:
                optimizer.zero_grad(set_to_none=True)
            
            with autocast('cuda', enabled=USE_AMP):
                out = model(imgs)
                loss = criterion(out, labels)
            
            if train:
                if scaler is not None:
                    scaler.scale(loss).backward()
                    scaler.unscale_(optimizer)
                    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
                    scaler.step(optimizer)
                    scaler.update()
                else:
                    loss.backward()
                    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
                    optimizer.step()
                
            running_loss += loss.item()
            preds = out.argmax(dim=1)
            epoch_preds.extend(preds.cpu().numpy())
            epoch_labels.extend(labels.cpu().numpy())
            pbar.set_postfix({'loss': f'{running_loss/max(1,len(epoch_labels)//BATCH_SIZE+1):.4f}'})

    avg_loss = running_loss / len(loader)
    macro_f1 = f1_score(epoch_labels, epoch_preds, average='macro', zero_division=0)
    return avg_loss, macro_f1


for epoch in range(1, WARMUP_EPOCHS + 1):
    tr_loss, tr_f1 = run_epoch(model, train_loader, criterion, optimizer_s1, device, train=True)
    vl_loss, vl_f1 = run_epoch(model, val_loader,   criterion, None,          device, train=False)
    scheduler_s1.step()
    train_losses.append(tr_loss); train_f1s.append(tr_f1)
    val_losses.append(vl_loss);   val_f1s.append(vl_f1)
    topk.update(model, vl_f1, epoch)
    mark = " ★" if vl_f1 > best_val_f1 else ""
    best_val_f1 = max(best_val_f1, vl_f1)
    print(f"  S1 Ep {epoch:02d}/{WARMUP_EPOCHS} | "
          f"train loss={tr_loss:.4f} F1={tr_f1:.4f} | "
          f"val loss={vl_loss:.4f} F1={vl_f1:.4f} | "
          f"lr={optimizer_s1.param_groups[0]['lr']:.2e}{mark}")

# ─────────────────────────────────────────────────────────────────────────────
# 14.  STAGE 2  —  Full unfreeze with small LR differential
# ─────────────────────────────────────────────────────────────────────────────

# GPU memory cleanup between stages
if torch.cuda.is_available():
    torch.cuda.empty_cache()

print(f"\n{'='*65}")
print(f"  STAGE 2 — Full unfreeze  (up to {STAGE2_EPOCHS} epochs, early-stop patience={PATIENCE})")
print(f"{'='*65}\n")

# Unfreeze all layers
for p in model.parameters():
    p.requires_grad = True

trainable_s2 = sum(p.numel() for p in model.parameters() if p.requires_grad)
print(f"  Trainable params (Stage 2): {trainable_s2:,}")

early_params  = list(model.layer1.parameters()) + list(model.layer2.parameters())
late_params   = (list(model.layer3.parameters()) + list(model.layer4.parameters())
                 + list(model.fc.parameters()))

optimizer_s2 = optim.AdamW([
    {'params': early_params, 'lr': 1e-5},
    {'params': late_params,  'lr': 8e-5},
], weight_decay=1e-3)

scheduler_s2 = optim.lr_scheduler.CosineAnnealingWarmRestarts(
    optimizer_s2, T_0=10, T_mult=2, eta_min=1e-7
)

patience_ctr = 0
total_epoch  = WARMUP_EPOCHS

for epoch in range(1, STAGE2_EPOCHS + 1):
    total_epoch += 1
    tr_loss, tr_f1 = run_epoch(model, train_loader, criterion, optimizer_s2, device, train=True)
    vl_loss, vl_f1 = run_epoch(model, val_loader,   criterion, None,          device, train=False)
    scheduler_s2.step()
    
    train_losses.append(tr_loss); train_f1s.append(tr_f1)
    val_losses.append(vl_loss);   val_f1s.append(vl_f1)

    improved = vl_f1 > best_val_f1
    if improved:
        best_val_f1  = vl_f1
        patience_ctr = 0
        mark = " ★ BEST"
    else:
        patience_ctr += 1
        mark = f" (patience {patience_ctr}/{PATIENCE})"

    topk.update(model, vl_f1, total_epoch)
    print(f"  S2 Ep {epoch:02d}/{STAGE2_EPOCHS} | "
          f"train loss={tr_loss:.4f} F1={tr_f1:.4f} | "
          f"val loss={vl_loss:.4f} F1={vl_f1:.4f} | "
          f"lr_late={optimizer_s2.param_groups[1]['lr']:.2e}"
          f"{mark}")

    if patience_ctr >= PATIENCE:
        print(f"\n  Early stopping at epoch {total_epoch}.")
        break

print(f"\n  Training complete.  Best Val Macro-F1 : {best_val_f1:.4f}")

# ─────────────────────────────────────────────────────────────────────────────
# 15.  ENSEMBLE EVALUATION  (average logits of top-3 checkpoints + 4-pass TTA)
# ─────────────────────────────────────────────────────────────────────────────
print(f"\n{'='*65}")
print(f"  TEST EVALUATION — Top-3 ensemble + 4-pass TTA")
print(f"{'='*65}\n")

# GPU memory cleanup before evaluation
if torch.cuda.is_available():
    torch.cuda.empty_cache()

ckpt_paths = topk.get_paths()
print(f"  Checkpoints in ensemble:")
for p in ckpt_paths:
    print(f"    {p}")

# Reuse a SINGLE model instance (saves ~42MB GPU memory vs building 3)
eval_model = build_model()
for p in eval_model.parameters():
    p.requires_grad = False

all_logits = None
for ckpt_path in ckpt_paths:
    eval_model.load_state_dict(torch.load(ckpt_path, weights_only=True))
    eval_model.eval()

    ckpt_logits = []
    with torch.no_grad(), autocast('cuda', enabled=USE_AMP):
        for imgs, _ in test_loader:
            B, n, C, H, W = imgs.shape
            imgs_flat   = imgs.view(B * n, C, H, W).to(device, non_blocking=True)
            logits_flat = eval_model(imgs_flat)
            logits      = logits_flat.view(B, n, NUM_CLASSES).mean(dim=1)
            ckpt_logits.append(logits.cpu())
    ckpt_logits = torch.cat(ckpt_logits, dim=0)

    if all_logits is None:
        all_logits = ckpt_logits
    else:
        all_logits += ckpt_logits

all_logits  /= len(ckpt_paths)
test_preds   = all_logits.argmax(dim=1).numpy()
test_labels  = test_df['label'].values

test_acc    = 100.0 * accuracy_score(test_labels, test_preds)
macro_f1    = f1_score(test_labels, test_preds, average='macro',    zero_division=0)
weighted_f1 = f1_score(test_labels, test_preds, average='weighted', zero_division=0)
class_f1s   = f1_score(test_labels, test_preds, average=None,
                       labels=list(range(NUM_CLASSES)), zero_division=0)

# ─────────────────────────────────────────────────────────────────────────────
# 16.  RESULTS PRINT
# ─────────────────────────────────────────────────────────────────────────────
unique_labels = sorted(np.unique(np.concatenate([test_labels, test_preds])))
target_names  = [LABEL_NAMES[i] for i in unique_labels]

print(f"\n  Full Classification Report:")
print(classification_report(test_labels, test_preds,
                             target_names=target_names,
                             labels=unique_labels,
                             zero_division=0))

print()
print("╔" + "═" * 55 + "╗")
print("║          FINAL F1-SCORE RESULTS  (Test Set)           ║")
print("║          ResNet-34  |  5-Class  |  4-TTA  |  Top-3    ║")
print("╠" + "═" * 55 + "╣")
print(f"║  Test Accuracy          :  {test_acc:>6.2f}%                 ║")
print("╠" + "═" * 55 + "╣")
print(f"║  Macro  F1-score        :  {macro_f1:.4f}  ← PRIMARY METRIC  ║")
print(f"║  Weighted F1-score      :  {weighted_f1:.4f}                  ║")
print("╠" + "═" * 55 + "╣")
print("║  Per-Class F1-scores:                                 ║")
for i, (name, score) in enumerate(zip(LABEL_NAMES, class_f1s)):
    bar  = '█' * int(score * 18)
    line = f"║  [{i}] {name:<18}  {score:.4f}  {bar:<18} ║"
    print(line)
print("╠" + "═" * 55 + "╣")
best_cls  = LABEL_NAMES[int(np.argmax(class_f1s))]
worst_cls = LABEL_NAMES[int(np.argmin(class_f1s))]
print(f"║  Best class   : {best_cls:<18}  F1={max(class_f1s):.4f}  ║")
print(f"║  Worst class  : {worst_cls:<18}  F1={min(class_f1s):.4f}  ║")
print("╚" + "═" * 55 + "╝")

# ─────────────────────────────────────────────────────────────────────────────
# 17.  PLOTS
# ─────────────────────────────────────────────────────────────────────────────
epochs_ran = range(1, len(train_losses) + 1)
stage2_start = WARMUP_EPOCHS + 0.5

fig, axes = plt.subplots(1, 3, figsize=(19, 5))
fig.suptitle("SMARTLACT AI v4 — ResNet-34 | 5-Class | 4-TTA | Top-3 Ensemble",
             fontsize=13, fontweight='bold')

# (a) Loss
ax = axes[0]
ax.plot(epochs_ran, train_losses, label='Train', color='#3B82F6')
ax.plot(epochs_ran, val_losses,   label='Val',   color='#EF4444')
ax.axvline(stage2_start, color='gray', linestyle=':', alpha=0.6, label='Stage 2 start')
ax.set_title('Focal Loss'); ax.set_xlabel('Epoch'); ax.set_ylabel('Loss')
ax.legend(); ax.grid(alpha=0.3)

# (b) Macro F1
ax = axes[1]
ax.plot(epochs_ran, train_f1s, label='Train F1 (≈)', color='#3B82F6')
ax.plot(epochs_ran, val_f1s,   label='Val F1',       color='#EF4444')
ax.axhline(macro_f1, color='#10B981', linestyle='--',
           label=f'Test Macro-F1 = {macro_f1:.4f}')
ax.axvline(stage2_start, color='gray', linestyle=':', alpha=0.6)
ax.set_title('Macro F1-score'); ax.set_xlabel('Epoch'); ax.set_ylabel('Macro F1')
ax.legend(); ax.grid(alpha=0.3); ax.set_ylim(0, 1.05)

# (c) Confusion matrix
ax = axes[2]
cm      = confusion_matrix(test_labels, test_preds, labels=list(range(NUM_CLASSES)))
cm_pct  = cm.astype(float) / (cm.sum(axis=1, keepdims=True) + 1e-6)
short   = [n[:5] for n in LABEL_NAMES]
sns.heatmap(cm_pct, annot=True, fmt='.2f', cmap='Blues',
            xticklabels=short, yticklabels=short, ax=ax, cbar=False)
for i in range(NUM_CLASSES):
    for j in range(NUM_CLASSES):
        ax.text(j + 0.5, i + 0.72, f'({cm[i,j]})',
                ha='center', va='center', fontsize=7, color='dimgray')
ax.set_title(f'Confusion Matrix\nMacro-F1 = {macro_f1:.4f}')
ax.set_xlabel('Predicted'); ax.set_ylabel('True')

plt.tight_layout()
plt.savefig('training_summary_v4.png', dpi=150, bbox_inches='tight')
print(f"\n  Training summary plot saved → training_summary_v4.png")

# Per-class F1 bar chart
COLOURS = ['#94A3B8', '#06B6D4', '#F59E0B', '#8B5CF6', '#10B981']
fig2, ax2 = plt.subplots(figsize=(9, 4))
bars = ax2.bar(LABEL_NAMES, class_f1s, color=COLOURS,
               edgecolor='white', linewidth=1.2)
ax2.set_ylim(0, 1.18)
ax2.set_ylabel('F1-score')
ax2.set_title('Per-class F1-scores on Test Set  (ResNet-34, 4-TTA, Top-3 Ensemble)')
for bar, score in zip(bars, class_f1s):
    ax2.text(bar.get_x() + bar.get_width() / 2, score + 0.02,
             f'{score:.3f}', ha='center', va='bottom',
             fontsize=10, fontweight='bold')
ax2.axhline(macro_f1, color='red', linestyle='--', linewidth=1.2,
            label=f'Macro avg = {macro_f1:.4f}')
ax2.legend(); ax2.grid(axis='y', alpha=0.3)
plt.xticks(rotation=15, ha='right')
plt.tight_layout()
plt.savefig('per_class_f1_v4.png', dpi=150, bbox_inches='tight')
print(f"  Per-class F1 chart saved   → per_class_f1_v4.png")

# ─────────────────────────────────────────────────────────────────────────────
# 18.  ARCHITECTURE SUMMARY CARD
# ─────────────────────────────────────────────────────────────────────────────
print()
print("╔" + "═" * 55 + "╗")
print("║              MODEL CONFIGURATION SUMMARY             ║")
print("╠" + "═" * 55 + "╣")
print("║  Backbone   : ResNet-34  (ImageNet pretrained)       ║")
print("║  Stage 1    : Freeze conv1-layer2, train layer3-fc   ║")
print(f"║               {WARMUP_EPOCHS} warmup epochs, lr=3e-4, CosineAnnealing  ║")
print("║  Stage 2    : Full unfreeze, differential LR         ║")
print("║               layer1/2 lr=1e-5  |  layer3/4/fc 8e-5 ║")
print(f"║               CosineWarmRestarts, patience={PATIENCE}        ║")
print("║  Head       : BN→Drop(0.4)→FC(512,256)→ReLU→         ║")
print("║               BN→Drop(0.25)→FC(256,5)                ║")
print("║  Loss       : Focal (γ=2.5) + smoothing=0.08         ║")
print("║               Class 1 weight multiplied by 2.0       ║")
print("║  Sampler    : WeightedRandomSampler (balanced)       ║")
print("║               Class 1 weight 16x boost               ║")
print("║  Oversample : Via sampler (no DataFrame duplication)  ║")
print("║  Augment    : Dual transforms (Heavy for Class 1)    ║")
print("║  TTA        : 4-pass (2 flips × 1 scales)           ║")
print("║  Ensemble   : Top-3 checkpoints by val macro-F1      ║")
print("║  AMP        : Mixed-precision (FP16) on GPU          ║")
print("║  Caching    : In-memory image cache                  ║")
print("╚" + "═" * 55 + "╝")

plt.close('all')  # non-blocking (plots already saved to disk)