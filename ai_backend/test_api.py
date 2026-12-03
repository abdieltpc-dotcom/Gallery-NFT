import requests
import json
import os

url = "http://127.0.0.1:8000/predict"
test_dir = "dataset_galeri_polnes/test/3D_Animation"

print("🚀 Mengirim gambar tes ke server API...")
try:
    # Secara otomatis mencari gambar pertama yang tersedia di folder test
    if not os.path.exists(test_dir):
        print(f"❌ Error: Folder direktori '{test_dir}' tidak ditemukan.")
    else:
        available_files = [f for f in os.listdir(test_dir) if f.endswith(('.jpg', '.jpeg'))]
        
        if not available_files:
            print(f"❌ Error: Tidak ada gambar JPG di dalam folder {test_dir}!")
        else:
            # Menggunakan gambar pertama yang ditemukan
            image_name = available_files[0]
            file_path = os.path.join(test_dir, image_name)
            
            print(f"📁 Gambar yang ditemukan dan digunakan: {file_path}")
            
            with open(file_path, "rb") as image_file:
                # Menyiapkan payload multipart/form-data
                files = {"file": (image_name, image_file, "image/jpeg")}
                response = requests.post(url, files=files)

            # Mencetak hasil JSON
            print("\n✅ Respons dari Server:")
            print(json.dumps(response.json(), indent=4))

except Exception as e:
    print(f"❌ Terjadi kesalahan: {e}")