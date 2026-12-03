import os
import numpy as np
import requests
from fastapi import FastAPI, UploadFile, File
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image
import uvicorn
from fastapi.middleware.cors import CORSMiddleware

# Konfigurasi API
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

app = FastAPI(title="Galeri NFT AI API - Kelompok 3")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_PATH = "model_cnn_galeri.keras"
try:
    model = load_model(MODEL_PATH)
    print("Model CNN berhasil dimuat.")
except Exception as e:
    print(f"Model CNN gagal dimuat: {e}")

CLASS_NAMES = ['3D_Animation', 'Illustration', 'UI_Design']

@app.get("/")
def read_root():
    return {"message": "Server AI & LLM Galeri NFT POLNES Aktif via REST API!"}

@app.post("/predict")
async def predict_image(file: UploadFile = File(...)):
    temp_file_path = f"temp_{file.filename}"
    with open(temp_file_path, "wb") as buffer:
        buffer.write(await file.read())
    
    try:
        # Tahap 1: Eksekusi Prediksi CNN
        img = image.load_img(temp_file_path, target_size=(224, 224))
        img_array = image.img_to_array(img)
        img_array = np.expand_dims(img_array, axis=0)
        img_array = img_array / 255.0
        
        predictions = model.predict(img_array)
        predicted_index = np.argmax(predictions[0])
        predicted_class = CLASS_NAMES[predicted_index]
        confidence = float(np.max(predictions[0]))
        
        # Tahap 2: Eksekusi LLM via REST API Murni (Anti-Bentrok)
        prompt = (
            f"Kamu adalah seorang kurator seni galeri digital. "
            f"Aku baru saja mengunggah sebuah karya seni dengan kategori '{predicted_class}'. "
            f"Buatkan satu paragraf deskripsi puitis, profesional, dan menarik untuk karya NFT ini "
            f"dalam bahasa Indonesia. Maksimal 40 kata. "
            f"Jangan gunakan format markdown, langsung tulis teksnya."
        )
        
        api_url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"
        headers = {'Content-Type': 'application/json'}
        payload = {
            "contents": [{"parts": [{"text": prompt}]}]
        }
        
        try:
            if not GEMINI_API_KEY:
                raise RuntimeError("GEMINI_API_KEY belum dikonfigurasi")

            llm_response = requests.post(api_url, headers=headers, json=payload)
            llm_response.raise_for_status() # Akan memicu error jika API gagal
            result_json = llm_response.json()
            generated_description = result_json['candidates'][0]['content']['parts'][0]['text'].strip()
        except Exception as api_err:
            # Jika API Gemini limit/error, kita siapkan deskripsi cadangan agar dApp tidak nge-hang
            generated_description = f"Sebuah mahakarya digital {predicted_class} yang revolusioner, siap menginspirasi ekosistem blockchain."
            print(f"Peringatan LLM: {api_err}")
        
        os.remove(temp_file_path)
        
        return {
            "status": "success",
            "filename": file.filename,
            "ai_prediction": predicted_class,
            "confidence_score": round(confidence * 100, 2),
            "ai_description": generated_description
        }
        
    except Exception as e:
        if os.path.exists(temp_file_path): os.remove(temp_file_path)
        return {"status": "error", "message": str(e)}

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)