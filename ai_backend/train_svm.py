import os
import cv2
import numpy as np
import pickle
from sklearn.svm import SVC
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix

# Konfigurasi
DATA_DIR = "./dataset_galeri_polnes"
CATEGORIES = ["3D_Animation", "Illustration", "UI_Design"]

# 1. Ekstraksi Fitur Klasik (Color Histogram)
def extract_histogram(image_path):
    # Membaca gambar menggunakan OpenCV
    image = cv2.imread(image_path)
    if image is None: return None
    
    image = cv2.resize(image, (224, 224)) # Resize standar
    # Mengekstrak histogram warna (B, G, R)
    hist = cv2.calcHist([image], [0, 1, 2], None, [8, 8, 8], [0, 256, 0, 256, 0, 256])
    cv2.normalize(hist, hist)
    
    # Flatten matriks menjadi vektor 1D
    return hist.flatten()

# 2. Menyiapkan Dataset
def load_data(split_name):
    print(f"Mengekstrak fitur dari folder: {split_name}...")
    X, y = [], []
    
    split_dir = os.path.join(DATA_DIR, split_name)
    for label_idx, category in enumerate(CATEGORIES):
        category_dir = os.path.join(split_dir, category)
        if not os.path.exists(category_dir): continue
            
        for file in os.listdir(category_dir):
            if not file.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')): continue
                
            img_path = os.path.join(category_dir, file)
            features = extract_histogram(img_path)
            
            if features is not None:
                X.append(features)
                y.append(label_idx) # Label: 0=3D, 1=Illust, 2=UI
                
    return np.array(X), np.array(y)

# Memuat Train dan Val (Untuk SVM, kita satukan Val ke Train untuk memperbanyak data)
X_train_raw, y_train_raw = load_data("train")
X_val_raw, y_val_raw = load_data("val")
X_test, y_test = load_data("test")

# Menggabungkan Train & Val agar SVM lebih presisi
X_train = np.vstack((X_train_raw, X_val_raw))
y_train = np.concatenate((y_train_raw, y_val_raw))

# 3. Melatih Model Baseline SVM
print("\n🚀 Memulai Pelatihan Model SVM (Baseline)...")
svm_model = SVC(kernel='rbf', C=1.0, gamma='scale', probability=True)
svm_model.fit(X_train, y_train)

# 4. Pengujian (Evaluasi Model)
print("\n📊 Hasil Evaluasi SVM pada Data Test:")
y_pred = svm_model.predict(X_test)

accuracy = accuracy_score(y_test, y_pred)
print(f"Akurasi Keseluruhan: {accuracy * 100:.2f}%")

print("\nDetail Laporan Klasifikasi:")
print(classification_report(y_test, y_pred, target_names=CATEGORIES))

# 5. Menyimpan Model SVM
with open('model_svm_baseline.pkl', 'wb') as f:
    pickle.dump(svm_model, f)
print("✅ Model SVM berhasil disimpan sebagai 'model_svm_baseline.pkl'")