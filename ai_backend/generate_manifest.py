import os
import csv
from datetime import datetime

# Konfigurasi Path
DATASET_DIR = "dataset_galeri_polnes"
OUTPUT_FILE = "Manifest_Dataset_Kelompok3.csv"

def generate_manifest():
    if not os.path.exists(DATASET_DIR):
        print(f"Error: Folder '{DATASET_DIR}' tidak ditemukan!")
        return

    manifest_data = []
    
    # Membaca struktur folder: train, val, test
    for split_name in os.listdir(DATASET_DIR):
        split_path = os.path.join(DATASET_DIR, split_name)
        if not os.path.isdir(split_path): continue
        
        # Membaca kategori: 3D_Animation, UI_Design, dll
        for category_name in os.listdir(split_path):
            category_path = os.path.join(split_path, category_name)
            if not os.path.isdir(category_path): continue
            
            # Membaca file gambar
            for file_name in os.listdir(category_path):
                if file_name.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                    # Menambahkan data ke baris CSV
                    manifest_data.append([
                        file_name, 
                        category_name,
                        split_name.upper(),
                        "Karya Orisinal / Izin Mahasiswa (Lab)", # Asumsi sumber default
                        datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                    ])

    # Menulis ke file CSV
    with open(OUTPUT_FILE, mode='w', newline='', encoding='utf-8') as file:
        writer = csv.writer(file)
        # Menulis Header
        writer.writerow(["Nama_File", "Kategori_Label", "Tipe_Split", "Sumber_Aset_Izin", "Tanggal_Merekam"])
        # Menulis Data
        writer.writerows(manifest_data)
        
    print(f"✅ Manifest berhasil dibuat: {OUTPUT_FILE}")
    print(f"Total gambar tercatat: {len(manifest_data)}")

if __name__ == "__main__":
    generate_manifest()