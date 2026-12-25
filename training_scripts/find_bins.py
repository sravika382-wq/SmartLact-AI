import pandas as pd
import numpy as np
from pathlib import Path
from glob import glob

df = pd.read_csv('project/milk_yield_labels.csv')
df.columns = df.columns.str.strip()
df = df[~df['DMY'].astype(str).isin(['N/A', '-', 'nan', ''])]
df['DMY'] = pd.to_numeric(df['DMY'], errors='coerce')
df = df[df['DMY'] > 0].dropna(subset=['DMY'])

img_dir = Path('B-mode_sonograms_bovine_mammary_gland')

# Build all (dmy, num_images) pairs
rows = []
for _, row in df.iterrows():
    cow_str = str(row['Cow']).strip()
    parts = cow_str.rsplit('_', 1)
    if len(parts) != 2:
        continue
    cow_base, tp = parts
    dmy = float(row['DMY'])
    imgs = glob(str(img_dir / cow_base / f'{cow_base}_{tp}_*.png'))
    if not imgs:
        imgs = glob(str(img_dir / cow_base / f'*{tp}*.png'))
    for ip in imgs:
        rows.append(dmy)

all_dmy = np.array(rows)
print(f"Total images: {len(all_dmy)}")
print(f"DMY range: {all_dmy.min():.1f} - {all_dmy.max():.1f}")
print(f"Percentiles: 20={np.percentile(all_dmy,20):.1f}, 40={np.percentile(all_dmy,40):.1f}, 60={np.percentile(all_dmy,60):.1f}, 80={np.percentile(all_dmy,80):.1f}")

# Try quintile-based splits
for q in [(20,40,60,80), (18,36,54,78), (15,35,55,80)]:
    cuts = [np.percentile(all_dmy, p) for p in q]
    bins = [0] + cuts + [999]
    counts = np.histogram(all_dmy, bins=bins)[0]
    print(f"\nPercentile splits {q}: boundaries={[round(c,1) for c in cuts]}")
    labels = ['Dry', 'Fresh', 'Peri', 'Late', 'Peak']
    for l, c in zip(labels, counts):
        print(f"  {l}: {c} images")

# Try manual boundaries
for boundaries in [
    [22, 32, 42, 50],
    [22, 34, 44, 52],
    [24, 34, 44, 52],
    [22, 32, 40, 48],
    [20, 30, 40, 48],
    [22, 33, 42, 50],
]:
    bins = [0] + boundaries + [999]
    counts = np.histogram(all_dmy, bins=bins)[0]
    print(f"\nBins {boundaries}: ")
    labels = ['Dry', 'Fresh', 'Peri', 'Late', 'Peak']
    for l, c in zip(labels, counts):
        print(f"  {l}: {c} images")
    print(f"  Min class: {min(counts)}, Max class: {max(counts)}, Ratio: {max(counts)/max(min(counts),1):.1f}x")
