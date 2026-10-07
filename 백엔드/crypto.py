from cryptography.fernet import Fernet
from dotenv import load_dotenv
import os

load_dotenv()

ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY")

if not ENCRYPTION_KEY:
    raise ValueError("ENCRYPTION_KEY가 .env에 없습니다.")

fernet = Fernet(ENCRYPTION_KEY.encode())


def encrypt_content(content: str) -> str:
    return fernet.encrypt(content.encode()).decode()


def decrypt_content(encrypted_content: str) -> str:
    return fernet.decrypt(encrypted_content.encode()).decode()