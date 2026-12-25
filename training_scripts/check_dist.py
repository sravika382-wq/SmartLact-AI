import pandas as pd
from pathlib import Path
from glob import glob

df = pd.read_csv('project/milk_yield_labels.csv')
df.columns = df.columns.str.strip()
df = df[~df['DMY'].astype(str).isin(['N/A', '-', 'nan', ''])]
df['DMY'] = pd.to_numeric(df['DMY'], errors='coerce')
df = df[df['DMY'] > 0].dropna(subset=['DMY'])

img_dir = Path('B-mode_sonograms_bovine_mammary_gland')

def dmy_to_class(d):
    if d <= 22: return 0
    elif d <= 32: return 1
    elif d <= 45: return 2
    else: return 3

counts = {0: 0, 1: 0, 2: 0, 3: 0}
for _, row in df.iterrows():
    cow_str = str(row['Cow']).strip()
    parts = cow_str.rsplit('_', 1)
    if len(parts) != 2:
        continue
    cow_base, tp = parts
    dmy = float(row['DMY'])
    label = dmy_to_class(dmy)
    imgs = glob(str(img_dir / cow_base / f'{cow_base}_{tp}_*.png'))
    if not imgs:
        imgs = glob(str(img_dir / cow_base / f'*{tp}*.png'))
    counts[label] += len(imgs)

labels = ['Dry(<=22)', 'Fresh(22-32)', 'Peri(32-45)', 'Late/Peak(>45)']
print('Image counts per class:')
for k, v in sorted(counts.items()):
    print(f'  {labels[k]}: {v}')
print(f'Total images: {sum(counts.values())}')
