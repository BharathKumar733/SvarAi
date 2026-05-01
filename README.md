# SvarAI - Voice Cloning Platform

This repository contains the complete source code for SvarAI, a voice cloning application featuring a backend server, a web frontend, and a mobile application.

## Project Structure

- `backend/`: FastAPI Python server handling voice cloning operations.
- `frontend/`: Vanilla HTML/JS/CSS web application.
- `SvarAi_app/`: Flutter mobile application.

---

## 1. Running the Backend

The backend is built with FastAPI and requires Python.

```bash
# Navigate to the backend directory
cd backend

# Create a virtual environment
python -m venv venv

# Activate the virtual environment
# On Windows:
.\venv\Scripts\activate
# On macOS/Linux:
# source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run the backend server
uvicorn app:app --host 0.0.0.0 --port 8000 --reload
```
The backend will be available at `http://localhost:8000`.

---

## 2. Running the Web Frontend

The frontend is a vanilla JS application. Due to browser security restrictions (CORS and AudioContext), you must serve the files via a local web server.

```bash
# Navigate to the frontend directory
cd frontend

# Run a local HTTP server using Python
python -m http.server 3000
```
Then, open your browser and navigate to `http://localhost:3000`.

---

## 3. Running the Flutter Mobile App

The mobile application is built with Flutter. Make sure you have the [Flutter SDK installed](https://docs.flutter.dev/get-started/install).

```bash
# Navigate to the app directory
cd SvarAi_app

# Get Flutter dependencies
flutter pub get

# Run the app on an attached device or emulator
flutter run
```

---

## Troubleshooting
- **Backend Disconnected**: Check if the backend is running on port 8000.
- **Microphone Error on Web**: Ensure you access the web frontend via `localhost` because browsers block microphone access on insecure origins without HTTPS.
