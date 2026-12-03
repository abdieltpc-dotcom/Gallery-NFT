import tensorflow as tf
from tensorflow.keras import layers, models, callbacks
import matplotlib.pyplot as plt
import os

# 1. Konfigurasi Dasar
BATCH_SIZE = 8  # Diperkecil agar cocok untuk dataset 40 gambar
IMG_SIZE = (224, 224)
DATA_DIR = "./dataset_galeri_polnes"
EPOCHS = 25

print("Memuat Dataset...")
# 2. Memuat Dataset (Split Train, Val, Test)
train_dataset = tf.keras.utils.image_dataset_from_directory(
    f"{DATA_DIR}/train", shuffle=True, batch_size=BATCH_SIZE, image_size=IMG_SIZE)
val_dataset = tf.keras.utils.image_dataset_from_directory(
    f"{DATA_DIR}/val", shuffle=True, batch_size=BATCH_SIZE, image_size=IMG_SIZE)
test_dataset = tf.keras.utils.image_dataset_from_directory(
    f"{DATA_DIR}/test", shuffle=False, batch_size=BATCH_SIZE, image_size=IMG_SIZE)

# Dapatkan nama kelas (3D_Animation, Illustration, UI_Design)
class_names = train_dataset.class_names
num_classes = len(class_names)
print(f"Kelas terdeteksi: {class_names}")

# 3. Pipeline Praproses & Augmentasi (Sesuai Syarat Proyek)
data_augmentation = tf.keras.Sequential([
    layers.RandomFlip("horizontal_and_vertical"),
    layers.RandomRotation(0.2),
    layers.RandomZoom(0.1),
])
normalization_layer = layers.Rescaling(1./255)

train_dataset = train_dataset.map(lambda x, y: (normalization_layer(data_augmentation(x, training=True)), y), num_parallel_calls=tf.data.AUTOTUNE)
val_dataset = val_dataset.map(lambda x, y: (normalization_layer(x), y), num_parallel_calls=tf.data.AUTOTUNE)
test_dataset = test_dataset.map(lambda x, y: (normalization_layer(x), y), num_parallel_calls=tf.data.AUTOTUNE)

# Optimasi RAM
train_dataset = train_dataset.cache().prefetch(buffer_size=tf.data.AUTOTUNE)
val_dataset = val_dataset.cache().prefetch(buffer_size=tf.data.AUTOTUNE)
test_dataset = test_dataset.cache().prefetch(buffer_size=tf.data.AUTOTUNE)

# 4. Arsitektur Model CNN Kecil
model = models.Sequential([
    layers.Conv2D(32, (3, 3), activation='relu', input_shape=(224, 224, 3)),
    layers.MaxPooling2D((2, 2)),
    layers.Conv2D(64, (3, 3), activation='relu'),
    layers.MaxPooling2D((2, 2)),
    layers.Conv2D(64, (3, 3), activation='relu'),
    layers.MaxPooling2D((2, 2)),
    layers.Flatten(),
    layers.Dense(64, activation='relu'),
    layers.Dropout(0.5), # Mencegah model menghafal dataset (overfitting)
    layers.Dense(num_classes, activation='softmax')
])

model.compile(optimizer='adam', loss='sparse_categorical_crossentropy', metrics=['accuracy'])

# 5. Pelatihan Model dengan Early Stopping
# Model otomatis berhenti berlatih jika akurasi validasi tidak membaik setelah 5 iterasi
early_stopping = callbacks.EarlyStopping(
    monitor='val_loss', 
    patience=5, 
    restore_best_weights=True
)

print("\n🚀 Memulai Proses Training CNN...")
history = model.fit(
    train_dataset,
    validation_data=val_dataset,
    epochs=EPOCHS,
    callbacks=[early_stopping]
)

# 6. Simpan Model & Visualisasi Evaluasi (Untuk Bukti Laporan)
model.save('model_cnn_galeri.keras')
print("\n✅ Model berhasil disimpan sebagai 'model_cnn_galeri.keras'")

# Membuat plot grafik akurasi untuk dilampirkan di Bab 3 (Metode AI)
plt.plot(history.history['accuracy'], label='Akurasi Latih')
plt.plot(history.history['val_accuracy'], label='Akurasi Validasi')
plt.title('Grafik Akurasi Pelatihan CNN - Galeri NFT')
plt.xlabel('Epoch')
plt.ylabel('Akurasi')
plt.legend(loc='lower right')
plt.savefig('grafik_akurasi_cnn.png')
print("📈 Grafik akurasi disimpan sebagai 'grafik_akurasi_cnn.png'")