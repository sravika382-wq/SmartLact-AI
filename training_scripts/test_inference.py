import torch
import sys
import os
import json
from PIL import Image

try:
    from torchvision import transforms
    from torchvision.models import resnet50, ResNet50_Weights
    import torch.nn as nn
except Exception as e:
    print(f"Import error: {e}")
    sys.exit(1)

# Re-define model locally to be safe
class MultiTaskModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.cnn = resnet50(weights=None)
        self.cnn.fc = nn.Identity()
        self.tabular = nn.Sequential(
            nn.Linear(2, 32),
            nn.ReLU(),
            nn.BatchNorm1d(32)
        )
        self.shared = nn.Sequential(
            nn.Linear(2048 + 32, 256),
            nn.ReLU(),
            nn.Dropout(0.5)
        )
        self.classifier = nn.Linear(256, 5)
        self.mastitis_head = nn.Linear(256, 1)
        self.regression_head = nn.Linear(256, 1)

    def forward(self, img, tab):
        img_feat = self.cnn(img)
        tab_feat = self.tabular(tab)
        x = torch.cat([img_feat, tab_feat], dim=1)
        x = self.shared(x)
        return self.classifier(x), self.mastitis_head(x), self.regression_head(x)

CLASS_NAMES = ['Dry Period', 'Fresh Cow', 'Peri-partum', 'Late Lactation', 'Peak Lactation']
_base_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
print(f"Using device: {device}")

try:
    model = MultiTaskModel()
    model_path = 'DairySonogram/backend/model/model.pth'
    print(f"Loading weights from {model_path}...")
    model.load_state_dict(torch.load(model_path, map_location=device))
    model.to(device)
    model.eval()
    print("Model loaded successfully.")
except Exception as e:
    print(f"Model load failed: {e}")
    sys.exit(1)

image_dir = 'B-mode_sonograms_bovine_mammary_gland'
all_imgs = []
if os.path.exists(image_dir):
    for root, dirs, files in os.walk(image_dir):
        for f in files:
            if f.endswith('.png'):
                all_imgs.append(os.path.join(root, f))
else:
    print(f"Image dir {image_dir} not found.")

if not all_imgs:
    # Try another folder
    image_dir = 'DairySonogram/backend/uploads'
    if os.path.exists(image_dir):
        for root, dirs, files in os.walk(image_dir):
            for f in files:
                if f.endswith('.png') or f.endswith('.jpg'):
                    all_imgs.append(os.path.join(root, f))

if not all_imgs:
    print("No images found to test.")
    sys.exit(0)

print(f"Testing {min(3, len(all_imgs))} images...")

for i in range(min(3, len(all_imgs))):
    img_path = all_imgs[i]
    print(f"\nImage: {os.path.basename(img_path)}")
    
    try:
        image = Image.open(img_path).convert("RGB")
        img_tensor = _base_transform(image).unsqueeze(0).to(device)
        
        for tab_val in [-1.0, 0.0, 1.0]:
            tab_input = torch.tensor([[tab_val, tab_val]], dtype=torch.float32).to(device)
            with torch.no_grad():
                cls_out, mast_out, reg_out = model(img_tensor, tab_input)
                probs = torch.nn.functional.softmax(cls_out[0], dim=0)
                conf, idx = torch.max(probs, 0)
                print(f"  Tab={tab_val:>4}: Pred={CLASS_NAMES[idx]:<15} Conf={conf.item():.4f}")
    except Exception as e:
        print(f"  Error processing image: {e}")
