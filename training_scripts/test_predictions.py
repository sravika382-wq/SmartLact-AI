import sys
sys.path.insert(0, 'DairySonogram/backend/model')
from predict import predict

base = 'B-mode_sonograms_bovine_mammary_gland'
tests = [
    ('2121', '2121_1_A_1.png',  'Late'),      # DMY=26.8 -> Late Lactation expected
    ('2121', '2121_10_A_1.png', 'Dry'),        # Timepoint 10 -> likely Dry Period
    ('2137', '2137_1_A_1.png',  'Late'),       # DMY=31.2 -> Late Lactation expected
    ('2112', '2112_1_A_1.png',  'Late'),       # DMY=27.2 -> Late Lactation expected
    ('2144', '2144_1_A_1.png',  'Peri'),       # DMY=23.1 -> Peri-partum expected
    ('2136', '2136_1_A_1.png',  'Late'),       # DMY=31.1 -> Late Lactation expected
]

results = {}
for cow, img, expected in tests:
    path = f'{base}/{cow}/{img}'
    r = predict(path)
    pred = r.get('prediction', 'ERROR')
    conf = r.get('confidence', 0)
    results[pred] = results.get(pred, 0) + 1
    marker = 'OK' if expected.lower() in pred.lower() else '??'
    print(f'[{marker}] {cow} | Expected~{expected:8s} | Got: {pred:18s} ({conf:.1f}%)')

print('\n--- Distribution ---')
for cls, count in sorted(results.items(), key=lambda x: -x[1]):
    print(f'  {cls}: {count}')
