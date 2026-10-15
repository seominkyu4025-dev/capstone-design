from cryptography.fernet import Fernet
from dotenv import load_dotenv
import os


load_dotenv()

ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY")

if not ENCRYPTION_KEY:
    raise ValueError("ENCRYPTION_KEY가 .env에 없습니다.")

fernet = Fernet(ENCRYPTION_KEY.encode())


# =========================
# 텍스트 암호화
# =========================

def encrypt_content(content: str) -> str:
    """
    문자열을 Fernet 방식으로 암호화합니다.
    """
    return fernet.encrypt(
        content.encode()
    ).decode()


# =========================
# 텍스트 복호화
# =========================

def decrypt_content(encrypted_content: str) -> str:
    """
    암호화된 문자열을 복호화합니다.
    """
    return fernet.decrypt(
        encrypted_content.encode()
    ).decode()


# =========================
# 파일 암호화
# =========================

def encrypt_file(file_data: bytes) -> bytes:
    """
    파일의 바이너리 데이터를 Fernet 방식으로 암호화합니다.

    입력:
        file_data: 원본 파일의 bytes

    반환:
        암호화된 파일의 bytes
    """
    return fernet.encrypt(file_data)


# =========================
# 파일 복호화
# =========================

def decrypt_file(encrypted_file_data: bytes) -> bytes:
    """
    암호화된 파일 데이터를 복호화합니다.

    입력:
        encrypted_file_data: 암호화된 파일의 bytes

    반환:
        원본 파일의 bytes
    """
    return fernet.decrypt(encrypted_file_data)