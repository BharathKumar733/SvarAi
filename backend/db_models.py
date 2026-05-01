# backend/db_models.py
from pymongo import MongoClient
from pymongo.collection import Collection
import certifi
from datetime import datetime
from typing import Optional
import os
from dotenv import load_dotenv

load_dotenv()

# MongoDB connection
uri = os.getenv("MONGO_URI")
if not uri:
    raise ValueError("MONGO_URI not found in environment variables")
client = MongoClient(
    uri,
    tls=True,
    tlsCAFile=certifi.where(),
    serverSelectionTimeoutMS=15000
)
db = client.voice_clone_db

# Collections
users_collection: Collection = db.users
voices_collection: Collection = db.voices

# Ensure indexes
users_collection.create_index("email", unique=True)
users_collection.create_index("username", unique=True, sparse=True)
voices_collection.create_index([("user_id", 1), ("created_at", -1)])
voices_collection.create_index([("user_id", 1), ("is_active", 1)])

class User:
    """User model"""
    def __init__(self, email: str, password_hash: str, username: Optional[str] = None):
        self.email = email
        self.password_hash = password_hash
        self.username = username
        self.created_at = datetime.utcnow()
        self.updated_at = datetime.utcnow()
        self.is_active = True
    
    def to_dict(self):
        return {
            "email": self.email,
            "password_hash": self.password_hash,
            "username": self.username,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "is_active": self.is_active
        }
    
    @staticmethod
    def create(user_data: dict) -> str:
        """Insert user and return user_id"""
        result = users_collection.insert_one(user_data)
        return str(result.inserted_id)
    
    @staticmethod
    def find_by_email(email: str) -> Optional[dict]:
        """Find user by email"""
        return users_collection.find_one({"email": email})
    
    @staticmethod
    def find_by_id(user_id: str) -> Optional[dict]:
        """Find user by ID"""
        from bson import ObjectId
        try:
            return users_collection.find_one({"_id": ObjectId(user_id)})
        except:
            return None

class Voice:
    """Voice model (max 2 per user)"""
    def __init__(self, user_id: str, voice_name: str, file_path: str, duration: float):
        self.user_id = user_id
        self.voice_name = voice_name
        self.file_path = file_path  # Path to audio file in uploads/user_id/
        self.duration = duration
        self.created_at = datetime.utcnow()
        self.is_active = True
    
    def to_dict(self):
        return {
            "user_id": self.user_id,
            "voice_name": self.voice_name,
            "file_path": self.file_path,
            "duration": self.duration,
            "created_at": self.created_at,
            "is_active": self.is_active
        }
    
    @staticmethod
    def create(voice_data: dict) -> str:
        """Insert voice and return voice_id"""
        # Check if user already has 2 active voices
        user_voices = voices_collection.count_documents({
            "user_id": voice_data["user_id"],
            "is_active": True
        })
        
        if user_voices >= 2:
            raise ValueError("User can only have 2 saved voices")
        
        result = voices_collection.insert_one(voice_data)
        return str(result.inserted_id)
    
    @staticmethod
    def get_user_voices(user_id: str) -> list:
        """Get all active voices for a user"""
        voices = list(voices_collection.find({
            "user_id": user_id,
            "is_active": True
        }).sort("created_at", -1))
        
        # Convert ObjectId to string
        for voice in voices:
            voice["_id"] = str(voice["_id"])
        
        return voices
    
    @staticmethod
    def delete_voice(voice_id: str, user_id: str) -> bool:
        """Soft delete a voice (set is_active=False)"""
        from bson import ObjectId
        try:
            result = voices_collection.update_one(
                {"_id": ObjectId(voice_id), "user_id": user_id},
                {"$set": {"is_active": False, "updated_at": datetime.utcnow()}}
            )
            return result.modified_count > 0
        except:
            return False
    
    @staticmethod
    def count_user_voices(user_id: str) -> int:
        """Count active voices for a user"""
        return voices_collection.count_documents({
            "user_id": user_id,
            "is_active": True
        })

# Test the models
if __name__ == "__main__":
    print("✅ Database models loaded successfully")
    print(f"✅ Collections: {db.list_collection_names()}")