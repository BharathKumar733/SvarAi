# backend/app.py - UPDATED VERSION
import os
import hashlib
import uuid
from datetime import datetime, timedelta
import shutil
import subprocess
from typing import Optional

from deep_translator import GoogleTranslator
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from jose import JWTError, jwt
from passlib.context import CryptContext
from bson import ObjectId

from audio_utils import enforce_16k_mono, get_audio_duration, reference_quality
from tts_engine import TTSEngine
from lang_utils import detect_language_safe
from db_models import users_collection, voices_collection, User, Voice

# -------------------------
# Config
# -------------------------
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# -------------------------
# Config
# -------------------------
SECRET_KEY = os.getenv("SECRET_KEY", "fallback_warning_secret_key")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# -------------------------
# Paths
# -------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
OUTPUT_DIR = os.path.join(BASE_DIR, "outputs")

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

# -------------------------
# Security
# -------------------------
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer(auto_error=False)

# -------------------------
# Helper Functions
# -------------------------
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    # bcrypt max is 72 bytes, normalize longer strings
    if len(password.encode('utf-8')) > 72:
        password = hashlib.sha256(password.encode('utf-8')).hexdigest()
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not credentials:
        raise credentials_exception
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = User.find_by_id(user_id)
    if user is None:
        raise credentials_exception
    return user

async def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
):
    if not credentials:
        return None

    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )
        user_id: str = payload.get("sub")
        if not user_id:
            return None
    except JWTError:
        return None

    user = User.find_by_id(user_id)
    return user

def get_user_upload_dir(user_id: str):
    """Get user-specific upload directory"""
    user_dir = os.path.join(UPLOAD_DIR, f"user_{user_id}")
    os.makedirs(user_dir, exist_ok=True)
    return user_dir

# -------------------------
# App
# -------------------------
app = FastAPI(title="Voice Cloning API")

tts_engine = TTSEngine()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/outputs", StaticFiles(directory=OUTPUT_DIR), name="outputs")
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# -------------------------
# Health Check
# -------------------------
@app.get("/")
def root():
    return {"status": "Voice Cloning API Running"}

# -------------------------
# Authentication Endpoints
# -------------------------
@app.post("/api/register")
async def register(
    email: str = Form(...),
    password: str = Form(...),
    username: Optional[str] = Form(None)
):
    # Password length check for bcrypt
    if len(password.encode('utf-8')) > 72:
        raise HTTPException(
            status_code=400,
            detail="Password too long (max 72 bytes). Please use a shorter password."
        )
    
    # Check if user exists
    if User.find_by_email(email):
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_data = {
        "email": email,
        "password_hash": get_password_hash(password),
        "username": username,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
        "is_active": True
    }
    
    user_id = User.create(user_data)
    
    # Create token
    access_token = create_access_token(
        data={"sub": user_id},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user_id,
        "email": email,
        "username": username
    }

@app.post("/api/login")
async def login(
    email: str = Form(...),
    password: str = Form(...)
):
    # Password length check
    if len(password.encode('utf-8')) > 72:
        raise HTTPException(
            status_code=400,
            detail="Password too long (max 72 bytes)"
        )
    
    user = User.find_by_email(email)
    if not user or not verify_password(password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=400, detail="Account deactivated")
    
    user_id = str(user["_id"])
    access_token = create_access_token(
        data={"sub": user_id},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user_id,
        "email": user["email"],
        "username": user.get("username")
    }

@app.get("/api/me")
async def read_users_me(current_user: dict = Depends(get_current_user)):
    return {
        "user_id": str(current_user["_id"]),
        "email": current_user["email"],
        "username": current_user.get("username"),
        "created_at": current_user["created_at"]
    }

# -------------------------
# Voice Management Endpoints
# -------------------------
@app.get("/api/voices")
async def get_user_voices(current_user: dict = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    voices = Voice.get_user_voices(user_id)
    return {"voices": voices}

@app.post("/api/voices")
async def save_voice(
    voice_name: str = Form(...),
    session_id: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    user_id = str(current_user["_id"])
    
    # Check voice count
    if Voice.count_user_voices(user_id) >= 2:
        raise HTTPException(status_code=400, detail="Maximum 2 voices allowed. Delete one first.")
    
    # Find the uploaded file
    user_dir = get_user_upload_dir(user_id)
    speaker_wav = os.path.join(user_dir, f"{session_id}_speaker.wav")
    
    # Fallback to global upload dir if not found (e.g. uploaded before login)
    if not os.path.exists(speaker_wav):
        global_wav = os.path.join(UPLOAD_DIR, f"{session_id}_speaker.wav")
        if os.path.exists(global_wav):
            speaker_wav = global_wav
        else:
            raise HTTPException(404, "Session audio not found")
    
    # Copy to user directory
    user_dir = get_user_upload_dir(user_id)
    voice_filename = f"voice_{uuid.uuid4().hex}.wav"
    voice_path = os.path.join(user_dir, voice_filename)
    
    import shutil
    shutil.copy2(speaker_wav, voice_path)
    
    duration = get_audio_duration(voice_path)
    
    # Save to database
    voice_data = {
        "user_id": user_id,
        "voice_name": voice_name,
        "file_path": voice_path,
        "duration": duration,
        "created_at": datetime.utcnow(),
        "is_active": True
    }
    
    voice_id = Voice.create(voice_data)
    
    return {
        "voice_id": voice_id,
        "voice_name": voice_name,
        "duration": duration,
        "file_path": voice_path
    }

@app.delete("/api/voices/{voice_id}")
async def delete_voice(voice_id: str, current_user: dict = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    
    if Voice.delete_voice(voice_id, user_id):
        return {"message": "Voice deleted successfully"}
    else:
        raise HTTPException(status_code=404, detail="Voice not found or not owned by user")

@app.get("/api/voice_file/{voice_id}")
async def get_voice_file(
    voice_id: str,
    current_user: dict = Depends(get_current_user)
):
    from bson import ObjectId
    
    # Verify ownership
    voice = voices_collection.find_one({
        "_id": ObjectId(voice_id),
        "user_id": str(current_user["_id"]),
        "is_active": True
    })
    
    if not voice:
        raise HTTPException(404, "Voice not found")
    
    # Return details for frontend
    # Note: frontend needs URL to play/load.
    # Since we mounted /uploads, we can construct the URL.
    # File path is absolute, e.g. .../uploads/user_ID/filename.wav
    filename = os.path.basename(voice["file_path"])
    user_id = str(current_user["_id"])
    
    # URL depends on where the file actually is.
    # Logic in save_voice puts it in user_dir, which is inside UPLOAD_DIR.
    # URL structure: /uploads/user_{user_id}/{filename}
    
    url = f"/uploads/user_{user_id}/{filename}"
    
    return {
        "voice_name": voice["voice_name"],
        "file_path": voice["file_path"],
        "url": url,
        "duration": voice.get("duration", 0)
    }

# -------------------------
# Upload reference voice (Updated for users)
# -------------------------
@app.post("/api/upload")
async def upload_audio(
    file: UploadFile = File(...),
    current_user: Optional[dict] = Depends(get_current_user_optional)
):
    session_id = uuid.uuid4().hex
    
    # Choose directory based on user or guest
    if current_user:
        user_id = str(current_user["_id"])
        user_dir = get_user_upload_dir(user_id)
        raw_path = os.path.join(user_dir, f"{session_id}_raw.wav")
        speaker_path = os.path.join(user_dir, f"{session_id}_speaker.wav")
    else:
        raw_path = os.path.join(UPLOAD_DIR, f"{session_id}_raw.wav")
        speaker_path = os.path.join(UPLOAD_DIR, f"{session_id}_speaker.wav")
    
    with open(raw_path, "wb") as f:
        f.write(await file.read())
    
    try:
        enforce_16k_mono(raw_path, speaker_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Audio processing failed: {e}")
    
    # Clean up raw file
    if os.path.exists(raw_path):
        os.remove(raw_path)
    
    duration = get_audio_duration(speaker_path)
    quality = reference_quality(speaker_path)
    
    return {
        "session_id": session_id,
        "similarity_hint": quality,
        "duration_sec": round(duration, 1),
        "is_user": current_user is not None
    }

# -------------------------
# Synthesize speech (Updated for users)
# -------------------------
@app.post("/api/synthesize")
async def synthesize(
    session_id: Optional[str] = Form(None),
    text: str = Form(...),
    style: str = Form("neutral"),
    voice_id: Optional[str] = Form(None),  # For saved voices
    current_user: Optional[dict] = Depends(get_current_user_optional)
):
    # Determine which audio to use
    if voice_id and current_user:
        # Use saved voice
        user_id = str(current_user["_id"])
        from bson import ObjectId
        voice = voices_collection.find_one({
            "_id": ObjectId(voice_id),
            "user_id": user_id,
            "is_active": True
        })
        
        if not voice:
            raise HTTPException(404, "Saved voice not found")
        
        speaker_wav = voice["file_path"]

        # FIX: Relocate file if path is from another machine (e.g. 'bhara' vs 'Sweet.Vellyn')
        # This makes the app portable across different computers using the same DB.
        if not os.path.exists(speaker_wav):
            filename = os.path.basename(speaker_wav)
            user_dir = get_user_upload_dir(user_id)
            reconstructed_path = os.path.join(user_dir, filename)
            
            print(f"⚠️ Path mismatch. Remapping '{speaker_wav}' -> '{reconstructed_path}'")
            speaker_wav = reconstructed_path
    else:
        # Use session audio (guest or new upload)
        if current_user:
            user_id = str(current_user["_id"])
            user_dir = get_user_upload_dir(user_id)
            speaker_wav = os.path.join(user_dir, f"{session_id}_speaker.wav")
        else:
            speaker_wav = os.path.join(UPLOAD_DIR, f"{session_id}_speaker.wav")
        
        if not os.path.exists(speaker_wav):
            raise HTTPException(404, "Speaker audio not found")
    
    # -----------------------------------------------
    # MAGIC TRANSLATION LAYER (User Request)
    # -----------------------------------------------
    language = None # Default initialization
    
    # Check for "te:" prefix to trigger auto-translation
    if text.strip().lower().startswith(("te:", "te ")):
        # Remove prefix. Handle both "te:" and "te "
        if text.strip().lower().startswith("te:"):
            raw_text = text.strip()[3:].strip()
        else:
            raw_text = text.strip()[3:].strip()
            
        try:
             print(f"🔄 Translating to Telugu: {raw_text}")
             # Validate length before translating to avoid timeouts
             if len(raw_text) > 2500:
                 raise Exception("Text too long for auto-translation (max 2500 chars)")
                 
             text = GoogleTranslator(source='auto', target='te').translate(raw_text)
             language = "te" # Force Telugu mode
             print(f"✅ Translated: {text}")
        except Exception as e:
             print(f"❌ Translation failed: {e}")
             # CRITICAL: Do not fallback silently. User asked for Telugu.
             raise HTTPException(status_code=500, detail=f"Translation failed: {str(e)}")

    # Language detection (if not forced by translation)
    if language != "te":
        language = detect_language_safe(text)
    
    # Apply character limits
    # English-to-English: No text limit
    # Other languages: Max 250 characters
    if language != "en" and len(text) > 250:
        raise HTTPException(
            status_code=400,
            detail=f"Non-English languages limited to 250 characters. Current: {len(text)}"
        )
    
    # Check duration for uploads (max 2 minutes)
    if not voice_id:  # Only for new uploads
        duration = get_audio_duration(speaker_wav)
        if duration > 120:  # 2 minutes
        # if duration > 1200:  # 2 minutes
            raise HTTPException(
                status_code=400,
                detail=f"Audio too long ({duration:.1f}s). Maximum 2 minutes."
            )
    
    quality = reference_quality(speaker_wav)
    
    # Generate output
    out_name = f"{session_id}_out.wav"
    out_path = os.path.join(OUTPUT_DIR, out_name)
    
    try:
        tts_engine.synthesize(
            text=text,
            speaker_wav=speaker_wav,
            out_path=out_path,
            language=language,
            style=style
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    
    return {
        "audio_url": f"http://localhost:8000/outputs/{out_name}",
        "language": language,
        "reference_quality": quality,
        "characters_used": len(text)
    }
