import json

with open('pinkymodel.ipynb', 'r', encoding='utf-8') as f:
    nb = json.load(f)

lines = []
for i, cell in enumerate(nb['cells']):
    if cell['cell_type'] == 'code':
        source = ''.join(cell.get('source', []))
        if source.strip():
            lines.append(source)
            lines.append('\n')

with open('pinkymodel.py', 'w', encoding='utf-8') as f:
    f.write('\n'.join(lines))

print('Done! Created pinkymodel.py')
