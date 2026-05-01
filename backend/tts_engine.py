# backend/tts_engine.py - UPDATED WITH ERROR HANDLING
try:
    from TTS.api import TTS
    import torch
    import os
    import re
    from transformers import VitsModel, AutoTokenizer
    import soundfile as sf
    import soundfile as sf
    import numpy as np
    from indic_transliteration import sanscript
    from indic_transliteration.sanscript import SchemeMap, SCHEMES, transliterate
    
    SUPPORTED_LANGS = {
        "en", "hi", "es", "fr", "de", "it", "pt", "pl",
        "tr", "ru", "nl", "cs", "ar", "zh-cn", "hu",
        "ko", "ja", "te"
    }
    
    def clean_text(text: str) -> str:
        # remove fancy quotes & symbols (major robotic cause)
        text = text.replace("“", '"').replace("”", '"')
        text = text.replace("‘", "'").replace("’", "'")
        # Allow Devanagari, Arabic, Telugu, AND Punctuation (.,?!-)
        # Preserving punctuation is crucial for natural pauses and intonation.
        text = re.sub(r"[^\w\s.,?!\-\u0900-\u097F\u0600-\u06FF\u0C00-\u0C7F]", "", text)
        return text.strip()
    
    class TTSEngine:
        def __init__(self):
            try:
                print("🔄 Loading TTS Engine...")
                self.tts = TTS(
                    model_name="tts_models/multilingual/multi-dataset/xtts_v2",
                    gpu=torch.cuda.is_available(),
                    progress_bar=False
                )
                self.available = True
                self.available = True
                print("✅ XTTS Engine loaded successfully")

                try:
                    # Remove MMS loading - we use XTTS + Transliteration exclusively for Cloning
                    # This saves RAM and avoids confusion.
                    self.telugu_model = None
                except Exception:
                    pass
            except ImportError as e:
                print(f"❌ TTS import error: {e}")
                print("Please install: pip install TTS==0.22.0 transformers==4.35.0")
                self.available = False
            except Exception as e:
                print(f"⚠️  TTS loading error: {e}")
                self.available = False
        
        def synthesize(self, text, speaker_wav, out_path, language, style="neutral"):
            if not self.available:
                raise Exception("TTS engine not available. Please check TTS installation.")
            
            text = clean_text(text)
            os.makedirs(os.path.dirname(out_path), exist_ok=True)

            # 🔥 ROBOTIC FIX: no speed change except narration styles
            speed = 1.0
            if style == "fast narration":
                speed = 1.08

            # Handle Telugu (te) -> Transliterate to Hindi -> Use XTTS Cloner
            # This enables Voice Cloning for Telugu by using the Hindi phonetic engine.
            if language == 'te':
                # Transliterate Telugu text to Devanagari (Hindi)
                try:
                    text_hindi = transliterate(text, sanscript.TELUGU, sanscript.DEVANAGARI)
                    print(f"🔹 Telugu Input: {text}")
                    print(f"🔸 Transliterated to Hindi Phonetics: {text_hindi}")
                    
                    # Synthesize using XTTS (Language='hi')
                    # TWEAK: Reduce speed to 0.85 for clearer articulation/neatness
                    # Cross-lingual cloning usually sounds better when slightly slower.
                    self.tts.tts_to_file(
                        text=text_hindi,
                        speaker_wav=speaker_wav,
                        language="hi",
                        speed=1.0,  # Revert to normal speed for naturalness
                        split_sentences=True, 
                        # Tuning parameters for stability
                        temperature=0.7, 
                        repetition_penalty=2.0,
                        file_path=out_path
                    )
                    return True
                except Exception as e:
                    print(f"Telugu cloning failed: {e}.")
                    raise e

            try:
                self.tts.tts_to_file(
                    text=text,
                    speaker_wav=speaker_wav,   # 20–45s clean WAV
                    language=language,
                    speed=speed,
                    file_path=out_path
                )
                return True
            except Exception as e:
                raise Exception(f"TTS synthesis failed: {str(e)}")
                
except ImportError as e:
    print(f"❌ Critical TTS import error: {e}")
    
    # Fallback dummy class
    class TTSEngine:
        def __init__(self):
            self.available = False
            print("⚠️  TTS engine unavailable - running in fallback mode")
        
        def synthesize(self, text, speaker_wav, out_path, language, style="neutral"):
            raise Exception("TTS engine not installed. Please install: pip install TTS==0.22.0 transformers==4.35.0")