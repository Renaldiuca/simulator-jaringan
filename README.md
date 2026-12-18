# Simulator Jaringan (FastAPI + MongoDB + React Native/Expo)

## 1. Backend (di VS Code: Terminal > New Terminal)
Prasyarat: Python 3.10+, MongoDB lokal (atau MongoDB Atlas, isi MONGO_URL).
    cd backend
    python -m venv venv
    venv\Scripts\activate          (Mac/Linux: source venv/bin/activate)
    pip install -r requirements.txt
    uvicorn main:app --reload --host 0.0.0.0 --port 8000
Dokumentasi API: http://localhost:8000/docs

Pengujian (tidak butuh MongoDB, memakai basis data tiruan):
    pytest -n auto

## 2. Aplikasi (terminal baru)
Prasyarat: Node.js LTS dan aplikasi Expo Go di HP.
    npx create-expo-app@latest simulator-jaringan --template blank
    (salin App.js dan folder src dari folder frontend ke dalam simulator-jaringan, timpa App.js)
    cd simulator-jaringan
    npx expo start
Pindai kode QR dengan Expo Go. Jika memakai HP asli, ubah API_URL di src/api.js
ke IP laptop (HP dan laptop harus satu Wi-Fi). Emulator Android memakai 10.0.2.2.

## 3. Membuat APK
    npm install -g eas-cli
    eas build -p android --profile preview
(perlu akun Expo gratis)
