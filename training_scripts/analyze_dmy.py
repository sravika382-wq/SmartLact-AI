import os
import pandas as pd
import numpy as np

csv_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "project", "milk_yield_labels.csv"))
df = pd.read_csv(csv_path)

df['DMY'] = df['DMY'].astype(str).str.replace(',', '').str.replace('-', '').str.strip()
df['DMY'] = pd.to_numeric(df['DMY'], errors='coerce')
df['DMY'] = df['DMY'].fillna(0.0)
df = df.dropna(subset=['Cow'])
df = df.drop_duplicates(subset=['Cow'])

dmy_vals = df['DMY'].values
zeros = (dmy_vals == 0).sum()
non_zeros = dmy_vals[dmy_vals > 0]

print(f"Total cows: {len(df)}")
print(f"DMY = 0: {zeros}")
print(f"DMY > 0: {len(non_zeros)}")
print(f"Percentiles of non-zero DMY:")
for p in [25, 33, 50, 66, 75]:
    print(f"  {p}th: {np.percentile(non_zeros, p):.1f}")

# Existing bins
bins_old = [-0.001, 0.0, 15.0, 25.0, 40.0, df['DMY'].max() + 0.1]
print("\nOld bins counts:")
print(pd.cut(df['DMY'], bins=bins_old).value_counts().sort_index())

# Adjusted bins
# Let's say we want 4 fairly equal classes out of the non-zero DMY
bins_new = [-0.001, 0.0, 20.0, 32.0, 45.0, df['DMY'].max() + 0.1]
print("\nSuggested new bins counts (e.g., 0, 20, 32, 45):")
print(pd.cut(df['DMY'], bins=bins_new).value_counts().sort_index())
