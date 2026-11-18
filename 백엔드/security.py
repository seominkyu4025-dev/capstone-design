import os
import secrets
from pathlib import Path
from cryptography.fernet import Fernet
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"

# 현재 폴더 및 상위 폴더의 .env 로드
load_dotenv(ENV_PATH)
load_dotenv(BASE_DIR.parent / ".env")

ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY")

# 유효한 Fernet 키인지 확인하고, 없거나 손상되었으면 깨끗한 .env로 새로 생성
try:
    if not ENCRYPTION_KEY:
        raise ValueError("Key missing")
    fernet = Fernet(ENCRYPTION_KEY.encode("utf-8"))
except Exception:
    ENCRYPTION_KEY = Fernet.generate_key().decode("utf-8")
    ENV_PATH.write_text(f"ENCRYPTION_KEY={ENCRYPTION_KEY}\n", encoding="utf-8")
    fernet = Fernet(ENCRYPTION_KEY.encode("utf-8"))
    print(f"[보안] 새로운 ENCRYPTION_KEY를 생성하여 {ENV_PATH}에 저장했습니다.")


# 1. 랜덤 Token 생성
def generate_token() -> str:
    return secrets.token_urlsafe(32)


# 2. 텍스트 암호화 / 복호화
def encrypt_text(plain_text: str) -> str:
    return fernet.encrypt(plain_text.encode("utf-8")).decode("utf-8")


def decrypt_text(encrypted_text: str) -> str:
    return fernet.decrypt(encrypted_text.encode("utf-8")).decode("utf-8")


# 3. 파일 바이너리 암호화 / 복호화
def encrypt_file(file_bytes: bytes) -> bytes:
    return fernet.encrypt(file_bytes)


def decrypt_file(encrypted_bytes: bytes) -> bytes:
    return fernet.decrypt(encrypted_bytes) 


