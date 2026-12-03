import os
import random
import shutil

# Konfigurasi Path
DATA_DIR = "./dataset_galeri_polnes"
SPLIT_RATIO = {"val": 0.2, "test": 0.2} # 20% untuk Val, 20% untuk Test. Sisanya (60%) otomatis untuk Train

def split_data():
    if not os.path.exists(DATA_DIR):
        print(f"Error: Folder '{DATA_DIR}' tidak ditemukan!")
        return

    train_dir = os.path.join(DATA_DIR, "train")
    if not os.path.exists(train_dir):
        print(f"Error: Folder '{train_dir}' tidak ditemukan!")
        return

    print("Memulai proses pemisahan (splitting) dataset...")

    for category in os.listdir(train_dir):
        category_path = os.path.join(train_dir, category)
        if not os.path.isdir(category_path):
            continue

        # Ambil semua file gambar di dalam kategori ini
        files = [f for f in os.listdir(category_path) if os.path.isfile(os.path.join(category_path, f))]
        random.shuffle(files) # Acak urutan agar adil

        total_files = len(files)
        val_count = max(1, int(total_files * SPLIT_RATIO["val"])) # Setidaknya 1 gambar
        test_count = max(1, int(total_files * SPLIT_RATIO["test"])) # Setidaknya 1 gambar

        # Memisahkan list file
        val_files = files[:val_count]
        test_files = files[val_count:val_count + test_count]
        # Sisa file tetap berada di folder 'train'

        # Memindahkan file ke folder 'val'
        val_category_dir = os.path.join(DATA_DIR, "val", category)
        os.makedirs(val_category_dir, exist_ok=True)
        for f in val_files:
            shutil.move(os.path.join(category_path, f), os.path.join(val_category_dir, f))

        # Memindahkan file ke folder 'test'
        test_category_dir = os.path.join(DATA_DIR, "test", category)
        os.makedirs(test_category_dir, exist_ok=True)
        for f in test_files:
            shutil.move(os.path.join(category_path, f), os.path.join(test_category_dir, f))

        print(f"✅ Kategori '{category}': {total_files} total -> Train: {total_files - val_count - test_count}, Val: {val_count}, Test: {test_count}")

    print("\nProses pemisahan dataset berhasil! Anda sekarang bisa menjalankan 'train_cnn.py'.")

if __name__ == "__main__":
    split_data()