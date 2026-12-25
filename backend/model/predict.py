"""
predict.py v3.0 — 5-class classification (matches smartlact_b4.py MilkNet)
Drop into DairySonogram/backend/model/predict.py
"""
import sys, json, os

import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision import transforms
from torchvision.models import efficientnet_b4, EfficientNet_B4_Weights
from PIL import Image

# --- Config ---
IMG_SIZE   = 380
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.pth")

CLASS_NAMES   = ["Dry Period", "Fresh Cow", "Peri-partum",
                 "Late Lactation", "Peak Lactation"]
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD  = [0.229, 0.224, 0.225]

# DMY boundaries for class mapping (informational)
DMY_BOUNDARIES = [22, 32, 45, 58]


# --- Model Architecture (must match smartlact_b4.py exactly) ---
class MilkNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.backbone = efficientnet_b4(weights=None)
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


# --- Global cache ---
_cached_model = None
_cached_device = None

def _load_model():
    global _cached_model, _cached_device
    if _cached_model is not None:
        return _cached_model, _cached_device

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model  = MilkNet().to(device)

    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(f"Model file not found at {MODEL_PATH}")

    model.load_state_dict(
        torch.load(MODEL_PATH, map_location=device, weights_only=True))
    model.eval()

    _cached_model  = model
    _cached_device = device
    return model, device


# --- Transforms ---
_tfm = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
])


def predict(image_path):
    try:
        model, device = _load_model()
    except Exception as e:
        return {"error": f"Model load error: {str(e)}"}

    try:
        img = Image.open(image_path).convert("RGB")

        # TTA: original + h-flip + v-flip
        views = [
            img,
            img.transpose(Image.FLIP_LEFT_RIGHT),
            img.transpose(Image.FLIP_TOP_BOTTOM),
        ]

        preds = []
        with torch.no_grad():
            for v in views:
                inp = _tfm(v).unsqueeze(0).to(device)
                preds.append(model(inp))

        avg_logits = torch.stack(preds).mean(0)
        probs = F.softmax(avg_logits / 0.7, dim=-1).squeeze()
        idx   = int(probs.argmax())

        return {
            "prediction":  CLASS_NAMES[idx],
            "confidence":  round(float(probs[idx]) * 100, 2),
            "mastitisRisk": False,
            "mastitisConfidence": 0,
            "dmyEstimate": 0,
        }
    except Exception as e:
        return {"error": f"Prediction failed: {str(e)}"}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No image path provided"}))
        sys.exit(1)
    print(json.dumps(predict(sys.argv[1])))
