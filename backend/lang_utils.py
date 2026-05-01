from langdetect import detect
import librosa
import numpy as np

SUPPORTED_LANGS = {
    "en", "hi", "es", "fr", "de", "it", "pt", "pl",
    "tr", "ru", "nl", "cs", "ar", "zh-cn", "hu",
    "ko", "ja", "te"
}

def detect_language_safe(text: str) -> str:
    # 1. Check for Telugu Unicode range explicitly (\u0C00-\u0C7F)
    # This is 100% accurate for Telugu script
    for char in text:
        if '\u0C00' <= char <= '\u0C7F':
            return "te"

    try:
        lang = detect(text)
        if lang == "zh":
            return "zh-cn"
        if lang in SUPPORTED_LANGS:
            return lang
    except:
        pass
    return "en"   # safe fallback

def reference_quality(wav_path):
    audio, sr = librosa.load(wav_path, sr=16000, mono=True)

    duration = len(audio) / sr
    rms = np.mean(librosa.feature.rms(y=audio))
    silence_ratio = np.mean(np.abs(audio) < 0.001)

    score = 0
    if 20 <= duration <= 45: score += 40
    if rms > 0.02: score += 30
    if silence_ratio < 0.2: score += 30

    if score >= 80: label = "Excellent"
    elif score >= 50: label = "Good"
    else: label = "Poor"

    return label
