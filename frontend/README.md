# Voice Cloning Frontend

This is the frontend implementation for the Voice Cloning application. It is a pure HTML/CSS/JS application that connects to the FastAPI backend.

## Prerequisites

1.  **Backend Running**: Ensure your FastAPI backend is running on `http://localhost:8000`.
    ```bash
    # From the backend directory
    
    # 1. Create a virtual environment
    python -m venv venv
    
    # 2. Activate the virtual environment
    # On Windows:
    .\venv\Scripts\activate
    # On macOS/Linux:
    # source venv/bin/activate
    
    # 3. Install dependencies
    pip install -r requirements.txt
    
    # 4. Run the backend server
    uvicorn app:app --host 0.0.0.0 --port 8000 --reload
    ```
## Setup & Running

Since this is a vanilla JS application, you don't need `npm install` or any build tools. However, due to browser security restrictions (CORS and AudioContext), you must serve the files via a local server rather than opening `index.html` directly.

### Option 1: Using Python (Recommended)
You can use Python's built-in HTTP server:

1.  Open a terminal in the `frontend` directory.
2.  Run:
    ```bash
    python -m http.server 3000
    ```
3.  Open your browser and navigate to `http://localhost:3000`.

### Option 2: VS Code Live Server
If you use VS Code:
1.  Install the "Live Server" extension.
2.  Right-click `index.html` and select "Open with Live Server".

## Features
- **Voice Recording**: Record audio directly in the browser (16kHz).
- **File Upload**: Drag and drop support for WAV/MP3 files.
- **Voice Cloning**: Visual simulation of the cloning process.
- **Text-to-Speech**: Generate speech with your cloned voice and emotion control.
- **Glassmorphism Design**: Modern UI with dark mode and animations.

## Troubleshooting
- **Microphone Error**: Ensure you are accessing via `localhost` (browsers block microphone on insecure origins).
- **Backend Disconnected**: Check if the backend is running on port 8000 and CORS is enabled for the frontend origin.

### Voice Not 100% Identical
This project uses pretrained YourTTS models.
- Expect ~70–85% similarity
- Perfect cloning requires training, which is intentionally NOT used
- Clean 30–120s input audio improves results

This is a model limitation, not a frontend or backend bug.
