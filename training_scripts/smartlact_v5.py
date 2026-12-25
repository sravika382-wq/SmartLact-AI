# -*- coding: utf-8 -*-
"""
smartlact_v5.py — 5-Class Bovine Sonogram Classifier (ResNet-18)
Uses QUANTILE-BASED binning for balanced classes.
"""

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
from torchvision import transforms
from torchvision.models import resnet18, ResNet18_Weights

import pandas as pd
import numpy as np
from PIL import Image
import os, glob, random, warnings
warnings.filterwarnings('ignore')

from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import f1_score, classification_report, confusion_matrix
import matplotlib.pyplot as plt
import seaborn as sns
from tqdm import tqdm

SEED = 42
random.seed(SEED); np.random.seed(SEED)
torch.manual_seed(SEED); torch.cuda.manual_seed_all(SEED)

print("=" * 65)
print("  SMARTLACT v5 — 5-Class (ResNet-18, Quantile Bins)")
print("=" * 65)

# ── Paths ──
DMY_CSV   = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "project", "milk_yield_labels.csv"))
IMG_DIR   = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "B-mode_sonograms_bovine_mammary_gland"))
SAVE_PATH = 'smartlact_v5_best.pth'

# ── 1. Load & Clean ──
df = pd.read_csv(DMY_CSV)
print(f"\nRaw: {len(df)} rows")
df['DMY'] = df['DMY'].astype(str).str.replace(',','').str.replace('-','').str.strip()
df['DMY'] = pd.to_numeric(df['DMY'], errors='coerce')
nan_n = df['DMY'].isna().sum()
df['DMY'] = df['DMY'].fillna(0.0)
df = df.dropna(subset=['Cow']).drop_duplicates(subset=['Cow'])
df['CowBase']   = df['Cow'].astype(str).str.split('_').str[0]
df['TimePoint'] = df['Cow'].astype(str).str.split('_').str[1].astype(int)
print(f"Clean: {len(df)} rows ({nan_n} NaN filled with 0)")
print(f"DMY range: {df['DMY'].min():.1f} - {df['DMY'].max():.1f}")

# ── 2. QUANTILE-BASED 5-Class Labels ──
# Class 0 = Dry (DMY=0), Classes 1-4 = quartiles of non-zero DMY
NUM_CLASSES = 5

nonzero = df.loc[df['DMY'] > 0, 'DMY']
q25, q50, q75 = nonzero.quantile([0.25, 0.50, 0.75]).values
print(f"\nNon-zero DMY quartiles: Q25={q25:.1f}  Q50={q50:.1f}  Q75={q75:.1f}")

NAMES = ['Dry Period', 'Low Yield', 'Mid Yield', 'High Yield', 'Peak Yield']
bins  = [-0.001, 0.0, q25, q50, q75, df['DMY'].max() + 0.1]
df['label'] = pd.cut(df['DMY'], bins=bins, labels=[0,1,2,3,4], right=True).astype(int)

print(f"\nBins: {[f'{b:.1f}' for b in bins]}")
print("Label distribution (timepoints):")
for i, nm in enumerate(NAMES):
    print(f"  [{i}] {nm:<16} {(df['label']==i).sum():>4}")

# ── 3. Per-Image DataFrame ──
records = []
for _, row in df.iterrows():
    cow, tp, lbl = row['CowBase'], row['TimePoint'], row['label']
    folder = os.path.join(IMG_DIR, cow)
    if not os.path.exists(folder): continue
    for p in glob.glob(os.path.join(folder, f"{cow}_{tp}_*.png")) + \
             glob.glob(os.path.join(folder, f"{cow}_{tp}_*.jpg")):
        records.append({'path': p, 'label': lbl, 'cow': cow})

img_df = pd.DataFrame(records).drop_duplicates(subset=['path'])
print(f"\nTotal images: {len(img_df)}")
for i, nm in enumerate(NAMES):
    print(f"  [{i}] {nm:<16} {(img_df['label']==i).sum():>5}")

# ── 4. Cow-Level Split (70/15/15) ──
gss1 = GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=SEED)
tr_i, tmp_i = next(gss1.split(img_df, groups=img_df['cow']))
train_df = img_df.iloc[tr_i].reset_index(drop=True)
tmp_df   = img_df.iloc[tmp_i].reset_index(drop=True)

gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=SEED)
v_i, e_i = next(gss2.split(tmp_df, groups=tmp_df['cow']))
val_df  = tmp_df.iloc[v_i].reset_index(drop=True)
test_df = tmp_df.iloc[e_i].reset_index(drop=True)

tc,vc,ec = set(train_df['cow']),set(val_df['cow']),set(test_df['cow'])
assert tc.isdisjoint(vc) and tc.isdisjoint(ec) and vc.isdisjoint(ec)

for tag, sdf in [('TRAIN',train_df),('VAL',val_df),('TEST',test_df)]:
    print(f"\n{tag}: {len(sdf)} imgs, {sdf['cow'].nunique()} cows")
    for i,nm in enumerate(NAMES):
        print(f"  [{i}] {nm:<16} {(sdf['label']==i).sum():>4}")
print("No cow leakage -- OK")

# ── 5. Transforms ──
MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]

train_tfm = transforms.Compose([
    transforms.Resize((256, 256)),
    transforms.RandomCrop(224),
    transforms.RandomHorizontalFlip(0.5),
    transforms.RandomVerticalFlip(0.3),
    transforms.RandomRotation(15),
    transforms.RandomAffine(0, translate=(0.08,0.08), scale=(0.92,1.08)),
    transforms.ColorJitter(0.25, 0.25, 0.15),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])

val_tfm = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])

class SonoDS(Dataset):
    def __init__(self, dataframe, transform):
        self.paths  = dataframe['path'].tolist()
        self.labels = dataframe['label'].tolist()
        self.tfm    = transform
    def __len__(self): return len(self.paths)
    def __getitem__(self, i):
        img = Image.open(self.paths[i]).convert('RGB')
        return self.tfm(img), self.labels[i]

train_ds = SonoDS(train_df, train_tfm)
val_ds   = SonoDS(val_df, val_tfm)
test_ds  = SonoDS(test_df, val_tfm)

# ── 6. Sampler ──
train_labels = train_df['label'].values
cls_counts   = np.bincount(train_labels, minlength=NUM_CLASSES).astype(float) + 1e-6
sample_w     = (1.0 / cls_counts)[train_labels]
sampler = WeightedRandomSampler(torch.from_numpy(sample_w).float(),
                                 num_samples=len(train_ds), replacement=True)

BS = 32
train_ld = DataLoader(train_ds, batch_size=BS, sampler=sampler, num_workers=0, pin_memory=True)
val_ld   = DataLoader(val_ds,   batch_size=BS, shuffle=False,   num_workers=0, pin_memory=True)
test_ld  = DataLoader(test_ds,  batch_size=BS, shuffle=False,   num_workers=0, pin_memory=True)

# ── 7. Model ──
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
print(f"\nDevice: {device}")

model = resnet18(weights=ResNet18_Weights.DEFAULT)
# Freeze conv1, bn1, layer1, layer2
for name, p in model.named_parameters():
    if not any(k in name for k in ('layer3','layer4','fc')):
        p.requires_grad = False

num_ftrs = model.fc.in_features
model.fc = nn.Sequential(
    nn.Dropout(0.4),
    nn.Linear(num_ftrs, 128),
    nn.ReLU(inplace=True),
    nn.Dropout(0.2),
    nn.Linear(128, NUM_CLASSES)
)
model = model.to(device)
print(f"ResNet-18: {sum(p.numel() for p in model.parameters() if p.requires_grad):,} trainable")

# ── 8. Loss & Optimizer ──
loss_w = torch.tensor(
    [cls_counts.sum()/(NUM_CLASSES*c) for c in cls_counts], dtype=torch.float
).to(device)
loss_w = loss_w / loss_w.sum() * NUM_CLASSES
print(f"Loss weights: {[f'{w:.2f}' for w in loss_w.cpu().numpy()]}")

criterion = nn.CrossEntropyLoss(weight=loss_w, label_smoothing=0.08)

optimizer = optim.AdamW([
    {'params': [p for n,p in model.named_parameters()
                if 'layer3' in n or 'layer4' in n and p.requires_grad], 'lr': 5e-5},
    {'params': model.fc.parameters(), 'lr': 5e-4},
], weight_decay=5e-4)

scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=40, eta_min=1e-7)

# ── 9. Train ──
EPOCHS, PATIENCE = 40, 12
best_f1, pat_c = 0.0, 0
hist = {'tl':[],'vl':[],'tf':[],'vf':[]}

print(f"\n{'='*65}")
print(f"  Training: {EPOCHS} epochs, patience={PATIENCE}")
print(f"{'='*65}\n")

for ep in range(1, EPOCHS+1):
    model.train()
    rl, pa, la = 0.0, [], []
    for imgs, labs in tqdm(train_ld, desc=f"Ep {ep:02d} T", leave=False):
        imgs, labs = imgs.to(device), labs.to(device)
        optimizer.zero_grad(set_to_none=True)
        out = model(imgs)
        loss = criterion(out, labs)
        if torch.isnan(loss): continue
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
        optimizer.step()
        rl += loss.item()
        pa.extend(out.argmax(1).cpu().numpy())
        la.extend(labs.cpu().numpy())
    scheduler.step()
    tl = rl/max(len(train_ld),1)
    tf = f1_score(la, pa, average='macro', zero_division=0)

    model.eval()
    vrl, vp, vla = 0.0, [], []
    with torch.no_grad():
        for imgs, labs in tqdm(val_ld, desc=f"Ep {ep:02d} V", leave=False):
            imgs, labs = imgs.to(device), labs.to(device)
            out = model(imgs)
            vrl += criterion(out, labs).item()
            vp.extend(out.argmax(1).cpu().numpy())
            vla.extend(labs.cpu().numpy())
    vl = vrl/max(len(val_ld),1)
    vf = f1_score(vla, vp, average='macro', zero_division=0)

    hist['tl'].append(tl); hist['vl'].append(vl)
    hist['tf'].append(tf); hist['vf'].append(vf)

    if vf > best_f1:
        best_f1 = vf; pat_c = 0
        torch.save(model.state_dict(), SAVE_PATH)
        m = " ** BEST **"
    else:
        pat_c += 1; m = f" (pat {pat_c}/{PATIENCE})"

    print(f"  Ep {ep:02d}/{EPOCHS} | TL={tl:.4f} TF1={tf:.4f} | VL={vl:.4f} VF1={vf:.4f} | lr={optimizer.param_groups[1]['lr']:.2e}{m}")
    if pat_c >= PATIENCE:
        print(f"\n  Early stop at epoch {ep}.")
        break

print(f"\n  Best Val F1: {best_f1:.4f}")

# ── 10. Test with TTA ──
print(f"\n{'='*65}")
print(f"  TEST (3-view TTA)")
print(f"{'='*65}\n")

model.load_state_dict(torch.load(SAVE_PATH, weights_only=True))
model.eval()

tta_tfms = [
    val_tfm,
    transforms.Compose([transforms.Resize((224,224)), transforms.RandomHorizontalFlip(p=1.0),
                         transforms.ToTensor(), transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.Resize((224,224)), transforms.RandomVerticalFlip(p=1.0),
                         transforms.ToTensor(), transforms.Normalize(MEAN, STD)]),
]

tp, tl = [], []
paths_t = test_df['path'].tolist()
labs_t  = test_df['label'].tolist()

with torch.no_grad():
    for i in tqdm(range(len(paths_t)), desc="TTA"):
        img = Image.open(paths_t[i]).convert('RGB')
        views = torch.stack([t(img) for t in tta_tfms]).to(device)
        avg = model(views).mean(0)
        tp.append(avg.argmax().item())
        tl.append(labs_t[i])

tp, tl = np.array(tp), np.array(tl)
acc = (tp==tl).mean()*100
mf1 = f1_score(tl, tp, average='macro', zero_division=0)

print(f"\n  Accuracy : {acc:.2f}%")
print(f"  Macro F1 : {mf1:.4f}\n")
print(classification_report(tl, tp, target_names=NAMES, zero_division=0))

# ── Plots ──
cm = confusion_matrix(tl, tp, labels=list(range(NUM_CLASSES)))
fig, ax = plt.subplots(figsize=(8,6))
sns.heatmap(cm, annot=True, fmt='d', cmap='Blues', xticklabels=NAMES, yticklabels=NAMES, ax=ax)
ax.set_title(f'Confusion Matrix — Acc={acc:.1f}% F1={mf1:.4f}')
ax.set_ylabel('True'); ax.set_xlabel('Predicted')
plt.tight_layout(); plt.savefig('confusion_matrix_v5.png', dpi=150)
print("  CM saved -> confusion_matrix_v5.png")

fig, axes = plt.subplots(1,2,figsize=(14,5))
axes[0].plot(hist['tl'],label='Train'); axes[0].plot(hist['vl'],label='Val')
axes[0].set_title('Loss'); axes[0].legend(); axes[0].grid(True,alpha=0.3)
axes[1].plot(hist['tf'],label='Train'); axes[1].plot(hist['vf'],label='Val')
axes[1].set_title('Macro F1'); axes[1].legend(); axes[1].grid(True,alpha=0.3)
plt.tight_layout(); plt.savefig('training_summary_v5.png', dpi=150)
print("  Plot saved -> training_summary_v5.png")

pf1 = f1_score(tl, tp, average=None, zero_division=0)
fig, ax = plt.subplots(figsize=(10,5))
colors = ['#e74c3c','#3498db','#f39c12','#2ecc71','#9b59b6']
bars = ax.bar(NAMES, pf1, color=colors)
for b,v in zip(bars,pf1):
    ax.text(b.get_x()+b.get_width()/2, b.get_height()+0.01, f'{v:.3f}', ha='center', fontweight='bold')
ax.set_ylim(0,1); ax.set_ylabel('F1'); ax.set_title('Per-Class F1')
ax.grid(axis='y',alpha=0.3); plt.tight_layout()
plt.savefig('per_class_f1_v5.png', dpi=150)
print("  Per-class F1 saved -> per_class_f1_v5.png")

print(f"\n{'='*65}")
print(f"  Accuracy={acc:.2f}%  Macro-F1={mf1:.4f}  Saved={SAVE_PATH}")
print(f"{'='*65}")
