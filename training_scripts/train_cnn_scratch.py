import os
import numpy as np
import pandas as pd
import tensorflow as tf
from tensorflow.keras import layers, models
import cv2
from sklearn.model_selection import train_test_split

# --- CONFIGURATION ---
IMG_SIZE = (224, 224) # MobileNetV2 standard size
BATCH_SIZE = 16
EPOCHS = 20
BASE_DIR = r'c:\Users\shash\shashii\.vscode\project_school_2-2'
IMAGE_DIR = os.path.join(BASE_DIR, 'B-mode_sonograms_bovine_mammary_gland')
LABELS_CSV = os.path.join(BASE_DIR, 'project', 'milk_yield_labels.csv')
MODEL_SAVE_PATH = os.path.join(BASE_DIR, 'DairySonogram', 'bovine_cnn_transfer.h5')

def get_label(stage, dmy):
    try:
        dmy_val = float(dmy)
    except:
        dmy_val = 0.0
    
    # 1. High Lactation: DMY > 45
    if dmy_val > 45:
        return 0 # "High Lactation"
    
    # 2. Peak Lactation: Stages 14-17
    if stage in [14, 15, 16, 17]:
        return 1 # "Peak Lactation"
    
    # 3. Dry Period: Stages 4-7
    if stage in [4, 5, 6, 7]:
        return 2 # "Dry Period"
    
    # 4. Late Lactation: Stages 1-3
    if stage in [1, 2, 3]:
        return 3 # "Late Lactation"
    
    # 5. Peri Partum / Fresh Cow: Stages 8-13
    if stage in [8, 9, 10, 11, 12, 13]:
        return 4 # "Peri Partum / Fresh Cow"
    
    return -1

def load_dataset():
    print("Loading dataset labels...")
    df_labels = pd.read_csv(LABELS_CSV)
    label_map = {}
    for _, row in df_labels.iterrows():
        label_map[row['Cow']] = row['DMY']

    file_paths = []
    labels = []

    print("Scanning image directories...")
    if not os.path.exists(IMAGE_DIR):
        print(f"Error: {IMAGE_DIR} not found!")
        return [], []

    for cow_id in os.listdir(IMAGE_DIR):
        cow_path = os.path.join(IMAGE_DIR, cow_id)
        if not os.path.isdir(cow_path):
            continue
        
        for img_name in os.listdir(cow_path):
            if not img_name.endswith('.png'):
                continue
            
            parts = img_name.replace('.png', '').split('_')
            if len(parts) < 2:
                continue
            
            sample_id = f"{parts[0]}_{parts[1]}"
            if sample_id in label_map:
                dmy = label_map[sample_id]
                if dmy == '-' or dmy == 'N/A':
                    continue
                
                try:
                    stage = int(parts[1])
                    lbl = get_label(stage, dmy)
                    
                    if lbl != -1:
                        file_paths.append(os.path.join(cow_path, img_name))
                        labels.append(lbl)
                except ValueError:
                    continue

    return file_paths, labels

def build_model():
    print("Building Transfer Learning model (MobileNetV2)...")
    base_model = tf.keras.applications.MobileNetV2(
        input_shape=(IMG_SIZE[0], IMG_SIZE[1], 3),
        include_top=False,
        weights='imagenet'
    )
    
    # Unfreeze the last 20 layers for fine-tuning
    base_model.trainable = True
    for layer in base_model.layers[:-20]:
        layer.trainable = False
    
    model = models.Sequential([
        # Data Augmentation layers
        layers.RandomFlip("horizontal", input_shape=(IMG_SIZE[0], IMG_SIZE[1], 3)),
        layers.RandomRotation(0.2),
        layers.RandomZoom(0.2),
        layers.RandomTranslation(0.1, 0.1),
        layers.RandomContrast(0.2),
        layers.RandomBrightness(0.2),
        
        base_model,
        layers.GlobalAveragePooling2D(),
        layers.BatchNormalization(),
        layers.Dense(128, activation='relu', kernel_regularizer=tf.keras.regularizers.l2(0.005)),
        layers.Dropout(0.4),
        layers.Dense(5, activation='softmax')
    ])
    
    # Adjusted learning rate for fine-tuning
    model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
                  loss='sparse_categorical_crossentropy',
                  metrics=['accuracy'])
    return model

class DataGenerator(tf.keras.utils.Sequence):
    def __init__(self, paths, labels, batch_size, **kwargs):
        super().__init__(**kwargs)
        self.paths = paths
        self.labels = labels
        self.batch_size = batch_size
        self.indices = np.arange(len(self.paths))
        self.on_epoch_end()
        
    def __len__(self):
        return int(np.ceil(len(self.paths) / self.batch_size))
        
    def __getitem__(self, index):
        batch_indices = self.indices[index * self.batch_size:(index + 1) * self.batch_size]
        batch_paths = [self.paths[i] for i in batch_indices]
        batch_labels = [self.labels[i] for i in batch_indices]
        
        images = []
        valid_labels = []
        for i, path in enumerate(batch_paths):
            img = cv2.imread(path)
            if img is None: continue
            img = cv2.resize(img, IMG_SIZE)
            # MobileNetV2 requires inputs in [-1, 1], so we use preprocess_input
            img = tf.keras.applications.mobilenet_v2.preprocess_input(img.astype(np.float32))
            images.append(img)
            valid_labels.append(batch_labels[i])
            
        if len(images) == 0:
            return np.zeros((0, IMG_SIZE[0], IMG_SIZE[1], 3)), np.zeros((0,))
            
        return np.array(images), np.array(valid_labels)
        
    def on_epoch_end(self):
        np.random.shuffle(self.indices)

def main():
    paths, labels = load_dataset()
    print(f"Total images found: {len(paths)}")
    
    if len(paths) == 0:
        print("Error: No valid images found!")
        return

    train_paths, val_paths, train_labels, val_labels = train_test_split(
        paths, labels, test_size=0.2, stratify=labels, random_state=42
    )

    model = build_model()
    model.summary()

    callbacks = [
        tf.keras.callbacks.EarlyStopping(patience=7, restore_best_weights=True),
        tf.keras.callbacks.ReduceLROnPlateau(factor=0.5, patience=3, min_lr=1e-6),
        tf.keras.callbacks.ModelCheckpoint(filepath=MODEL_SAVE_PATH, save_best_only=True, monitor='val_accuracy', verbose=1)
    ]

    print("Starting training with Transfer Learning...")
    train_gen = DataGenerator(train_paths, train_labels, BATCH_SIZE)
    val_gen = DataGenerator(val_paths, val_labels, BATCH_SIZE)

    history = model.fit(
        train_gen,
        validation_data=val_gen,
        epochs=EPOCHS,
        callbacks=callbacks
    )

    if not os.path.exists(os.path.dirname(MODEL_SAVE_PATH)):
        os.makedirs(os.path.dirname(MODEL_SAVE_PATH))

    print(f"Training complete. Saving model to {MODEL_SAVE_PATH}")
    model.save(MODEL_SAVE_PATH)
    
    print("\nTraining report summary:")
    print(f"Final Accuracy: {history.history['accuracy'][-1]:.4f}")
    print(f"Final Val Accuracy: {history.history['val_accuracy'][-1]:.4f}")

if __name__ == "__main__":
    main()
