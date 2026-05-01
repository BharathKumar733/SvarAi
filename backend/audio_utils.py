import subprocess
import librosa
import soundfile as sf
import numpy as np
import os

def enforce_16k_mono(input_path, output_path):
    """
    Converts ANY audio file (wav/mp3/webm/ogg/m4a/etc)
    into 16kHz mono PCM WAV for YourTTS
    """

    temp_wav = input_path + "_ffmpeg.wav"
    denoised_wav = input_path + "_denoised.wav"

    # 1️⃣ Convert using ffmpeg (universal decoder)
    subprocess.run(
        [
            "ffmpeg",
            "-y",                # overwrite
            "-i", input_path,    # input file
            "-ac", "1",          # mono
            "-ar", "22050",      # 22kHz (XTTS Native) - Better than 16k
            "-vn",               # no video
            temp_wav
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=True
    )

    # 2️⃣ SKIP AGGRESSIVE DENOISING to preserve voice character
    # The user complained about "not good" Quality. Neural denoisers can strip voice details.
    # We will just use the converted 22k mono file directly.
    # If background noise is an issue, frontend noise suppression is better.
    audio_input = temp_wav

    # 3️⃣ Load clean/denoised wav
    # Load at 22050Hz
    audio, _ = librosa.load(audio_input, sr=22050, mono=True)
    
    # Trim silence (important for cloning accuracy)
    audio, _ = librosa.effects.trim(audio, top_db=20)

    if audio is None or len(audio) == 0:
        os.remove(temp_wav)
        if os.path.exists(denoised_wav):
            os.remove(denoised_wav)
        raise ValueError("Audio conversion failed")

    # 4️⃣ OPTIMIZATION: Smart "Highest Energy" Crop
    # Instead of blindly taking the first 30s, we find the "loudest" 15 second window.
    # This avoids silence or weak intros and grabs the core speech.
    
    target_duration = 30 # seconds (max limit)
    min_duration = 10 # seconds (preferred window)
    sr = 22050 # Updated SR
    total_samples = len(audio)
    
    if total_samples > target_duration * sr:
        # We need to crop. User requested more context.
        # Adjusted to 12s (Balanced: More prosody than 6s, less dilution than 30s)
        window_size = 12 * sr 
        step_size = 1 * sr # 1s steps
        
        max_energy = -1
        best_start = 0
        
        # Simple sliding window to find max RMS energy
        for start in range(0, total_samples - window_size, step_size):
            segment = audio[start : start + window_size]
            energy = np.sum(segment**2) # sum of squares
            if energy > max_energy:
                max_energy = energy
                best_start = start
        
        # Crop to the best window (12s)
        audio = audio[best_start : best_start + window_size]
        print(f"✂️ Smart Crop: Selected 12s window starting at {best_start/sr:.2f}s (Energy: {max_energy:.2f})")
    else:
        # If < 30s, keep it all? 
        # If > 12s, enforce the window to ensure quality
        if total_samples > 12 * sr:
             window_size = 12 * sr
             step_size = 1 * sr
             max_energy = -1
             best_start = 0
             for start in range(0, total_samples - window_size, step_size):
                 segment = audio[start : start + window_size]
                 energy = np.sum(segment**2)
                 if energy > max_energy:
                     max_energy = energy
                     best_start = start
             audio = audio[best_start : best_start + window_size]
             print(f"✂️ Smart Crop (Medium): Selected 12s window starting at {best_start/sr:.2f}s")

    # 5️⃣ Normalize
    audio = audio / max(1e-6, np.max(np.abs(audio)))

    # 6️⃣ Save final wav
    sf.write(output_path, audio, 22050, subtype="PCM_16")

    # 7️⃣ Cleanup
    os.remove(temp_wav)
    if os.path.exists(denoised_wav):
        os.remove(denoised_wav)

def get_audio_duration(file_path):
    """Returns duration of audio file in seconds"""
    try:
        return librosa.get_duration(path=file_path)
    except:
        return 0

def reference_quality(file_path):
    """
    Analyze reference audio quality and return a quality hint.
    Returns: "Excellent", "Good", or "Poor"
    """
    try:
        # Load audio
        y, sr = librosa.load(file_path, sr=16000, mono=True)
        duration = len(y) / sr
        
        # Rule 1: Duration check (optimal 20-45 seconds)
        if 20 <= duration <= 45:
            duration_score = 1.0
        elif 10 <= duration < 20 or 45 < duration <= 60:
            duration_score = 0.7
        else:
            duration_score = 0.3
        
        # Rule 2: Audio energy (simple loudness check)
        rms = np.sqrt(np.mean(y**2))
        if rms > 0.05:  # Good loudness
            loudness_score = 1.0
        elif rms > 0.01:  # Acceptable
            loudness_score = 0.7
        else:  # Too quiet
            loudness_score = 0.3
        
        # Rule 3: Background noise estimate
        # Simple approach: check if there are very quiet segments
        chunk_size = sr * 2  # 2-second chunks
        chunks = [y[i:i+chunk_size] for i in range(0, len(y), chunk_size)]
        chunk_energies = [np.sqrt(np.mean(chunk**2)) for chunk in chunks if len(chunk) > 0]
        
        if len(chunk_energies) > 0:
            energy_std = np.std(chunk_energies)
            if energy_std < 0.02:  # Consistent energy (good)
                noise_score = 1.0
            elif energy_std < 0.05:  # Some variation
                noise_score = 0.7
            else:  # Inconsistent (likely background noise)
                noise_score = 0.4
        else:
            noise_score = 0.5
        
        # Combined score
        total_score = (duration_score * 0.4 + 
                      loudness_score * 0.4 + 
                      noise_score * 0.2)
        
        # Map to quality labels
        if total_score >= 0.8:
            return "Excellent"
        elif total_score >= 0.6:
            return "Good"
        else:
            return "Poor"
            
    except Exception as e:
        print(f"Quality check error: {e}")
        return "Good"  # Default fallback

