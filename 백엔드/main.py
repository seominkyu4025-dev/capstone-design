from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import psycopg
from dotenv import load_dotenv
import os
import secrets
import hashlib
import hmac
import asyncio
import io
import zipfile
from datetime import datetime, timedelta
from pathlib import Path

from 백엔드.crypto import encrypt_content, decrypt_content, fernet

from pathlib import Path

ALLOWED_EXTENSIONS = {
    # 문서
    ".pdf", ".txt", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".hwp", ".hwpx", ".csv",
    # 이미지
    ".png", ".jpg", ".jpeg", ".gif", ".webp",
    # 압축
    ".zip", ".7z",
}

FRONTEND_VIEW_URL = os.getenv("FRONTEND_VIEW_URL", "http://127.0.0.1:5500/view.html")
raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://127.0.0.1:5500,http://localhost:5500"
)
CORS_ORIGINS = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
# ============================================================
# 환경 설정
# ============================================================

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise ValueError(".env 파일에 DATABASE_URL이 설정되어 있지 않습니다.")

# 실행 위치와 관계없이 프로젝트 폴더의 uploads를 사용
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

FRONTEND_VIEW_URL = "http://127.0.0.1:5500/프론트엔드/view.html"

MAX_OTP_ATTEMPTS = 5
MAX_FILE_SIZE = 10 * 1024 * 1024
CLEANUP_INTERVAL_SECONDS = 60

# 허용 확장자
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".txt", ".docx", ".xlsx"}


# ============================================================
# FastAPI 앱 및 만료 정리 작업
# ============================================================

_cleanup_task = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _cleanup_task

    # 서버 시작 시 만료 데이터 정리
    await asyncio.to_thread(ensure_schema)    
    await asyncio.to_thread(cleanup_expired_links)
    _cleanup_task = asyncio.create_task(expired_cleanup_loop())

    try:
        yield
    finally:
        if _cleanup_task is not None:
            _cleanup_task.cancel()
            try:
                await _cleanup_task
            except asyncio.CancelledError:
                pass
            _cleanup_task = None


app = FastAPI(
    title="OneLink API",
    description="일회용 보안 링크 공유 서비스",
    version="0.8.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# 요청 모델
# ============================================================

class LinkCreate(BaseModel):
    content: str
    expire_minutes: int = Field(default=60, ge=1, le=10080)
    one_time: bool = True


class OTPVerify(BaseModel):
    otp: str


# ============================================================
# 공통 함수
# ============================================================

def get_connection():
    return psycopg.connect(DATABASE_URL)

def ensure_schema():
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS links (
                    id SERIAL PRIMARY KEY,
                    token TEXT UNIQUE NOT NULL,
                    content TEXT,
                    created_at TIMESTAMP NOT NULL,
                    expires_at TIMESTAMP NOT NULL,
                    viewed BOOLEAN NOT NULL DEFAULT FALSE,
                    file_path TEXT,
                    file_name TEXT,
                    file_size BIGINT,
                    content_type TEXT,
                    otp_hash TEXT NOT NULL,
                    otp_attempts INTEGER NOT NULL DEFAULT 0,
                    otp_locked BOOLEAN NOT NULL DEFAULT FALSE,
                    one_time BOOLEAN NOT NULL DEFAULT TRUE
                )
                """
            )
            cur.execute(
                """
                ALTER TABLE links
                ADD COLUMN IF NOT EXISTS one_time BOOLEAN NOT NULL DEFAULT TRUE
                """
            )
        conn.commit()
    finally:
        conn.close()

def generate_otp():
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(otp: str, token: str):
    return hashlib.sha256(f"{token}:{otp}".encode()).hexdigest()


def verify_otp(otp: str, token: str, otp_hash: str):
    if not otp.isdigit() or len(otp) != 6:
        return False
    calculated_hash = hash_otp(otp, token)
    return hmac.compare_digest(calculated_hash, otp_hash)


def resolve_file_path(file_path: str) -> Path:
    """DB에 저장된 경로를 절대 경로로 변환한다."""
    path = Path(file_path)
    if not path.is_absolute():
        # 기존 DB의 uploads\\파일명 상대경로도 프로젝트 기준으로 해석
        path = BASE_DIR / path
    return path.resolve()


def delete_file_if_exists(file_path: str) -> bool:
    """파일 삭제 성공 또는 이미 없음이면 True를 반환한다."""
    if not file_path:
        return True

    path = resolve_file_path(file_path)

    # uploads 폴더 외부의 파일을 실수로 삭제하지 않도록 보호
    try:
        path.relative_to(UPLOAD_DIR.resolve())
    except ValueError:
        print(f"허용된 업로드 폴더 밖의 경로라 삭제하지 않습니다: {path}")
        return False

    try:
        if path.exists():
            path.unlink()
            print(f"파일 삭제 완료: {path}")
        return True
    except OSError as error:
        print(f"파일 삭제 실패: {path} / {error}")
        return False


# ============================================================
# 업로드 파일 보안 검사
# ============================================================

def validate_file_signature(filename: str, file_data: bytes) -> tuple[bool, str]:
    """
    확장자 허용 목록과 파일 내용의 대표 시그니처를 검사한다.
    DOCX/XLSX는 ZIP 내부의 OOXML 구성 파일도 확인한다.
    """
    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        return False, "허용되지 않은 파일 형식입니다. (pdf, png, jpg, jpeg, txt, docx, xlsx만 가능)"

    if not file_data:
        return False, "빈 파일은 업로드할 수 없습니다."

    if extension == ".pdf":
        if not file_data.startswith(b"%PDF-"):
            return False, "PDF 확장자와 실제 파일 형식이 일치하지 않습니다."

    elif extension == ".png":
        if not file_data.startswith(b"\x89PNG\r\n\x1a\n"):
            return False, "PNG 확장자와 실제 파일 형식이 일치하지 않습니다."

    elif extension in {".jpg", ".jpeg"}:
        if not file_data.startswith(b"\xff\xd8\xff"):
            return False, "JPEG 확장자와 실제 파일 형식이 일치하지 않습니다."

    elif extension == ".txt":
        # UTF-8 텍스트만 허용하고, 바이너리 파일의 흔한 특징인 NUL 바이트를 거부
        if b"\x00" in file_data:
            return False, "TXT 파일에 바이너리 데이터가 포함되어 있습니다."
        try:
            file_data.decode("utf-8-sig")
        except UnicodeDecodeError:
            return False, "TXT 파일은 UTF-8 인코딩이어야 합니다."

    elif extension in {".docx", ".xlsx"}:
        try:
            with zipfile.ZipFile(io.BytesIO(file_data)) as archive:
                names = set(archive.namelist())

                if "[Content_Types].xml" not in names:
                    return False, "Office 문서의 내부 구조가 올바르지 않습니다."

                if extension == ".docx":
                    required = {"word/document.xml"}
                    if not required.issubset(names):
                        return False, "DOCX 문서의 내부 구조가 올바르지 않습니다."

                if extension == ".xlsx":
                    required = {"xl/workbook.xml"}
                    if not required.issubset(names):
                        return False, "XLSX 문서의 내부 구조가 올바르지 않습니다."

                # 문서 내부 파일을 압축 해제하지 않고 손상 여부만 검사
                bad_member = archive.testzip()
                if bad_member is not None:
                    return False, "Office 문서 내부 데이터가 손상되었습니다."

        except (zipfile.BadZipFile, OSError, RuntimeError):
            return False, "DOCX/XLSX 확장자와 실제 파일 형식이 일치하지 않습니다."

    return True, "파일 형식 검사 통과"


# ============================================================
# 만료된 링크 및 파일 자동 정리
# ============================================================

def cleanup_expired_links():
    """
    만료된 링크를 찾아 파일을 먼저 삭제하고 DB 레코드를 삭제한다.
    파일 삭제 실패 시 DB 기록을 남겨 다음 주기에 재시도한다.
    """
    conn = None

    try:
        conn = get_connection()

        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, file_path
                FROM links
                WHERE expires_at <= %s
                ORDER BY expires_at
                FOR UPDATE SKIP LOCKED
                """,
                (datetime.now(),),
            )
            expired_links = cur.fetchall()
            deleted_count = 0

            for link_id, file_path in expired_links:
                if file_path and not delete_file_if_exists(file_path):
                    continue

                cur.execute("DELETE FROM links WHERE id = %s", (link_id,))
                deleted_count += cur.rowcount

        conn.commit()

        if deleted_count:
            print(f"만료 링크 {deleted_count}건 정리 완료")

    except Exception as error:
        if conn is not None:
            conn.rollback()
        print(f"만료 링크 정리 중 오류: {error}")

    finally:
        if conn is not None:
            conn.close()


async def expired_cleanup_loop():
    while True:
        await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)
        await asyncio.to_thread(cleanup_expired_links)


# ============================================================
# 기본 상태 확인
# ============================================================

@app.get("/")
def root():
    return {"service": "OneLink", "status": "running"}


@app.get("/health")
def health():
    return {"status": "ok"}


# ============================================================
# 텍스트 보안 링크 생성
# ============================================================

@app.post("/api/links")
def create_link(data: LinkCreate):
    token = secrets.token_urlsafe(32)
    otp = generate_otp()
    otp_hash = hash_otp(otp, token)

    created_at = datetime.now()
    expires_at = created_at + timedelta(minutes=data.expire_minutes)
    encrypted_content = encrypt_content(data.content)

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO links
                    (token, content, created_at, expires_at, viewed,
                     otp_hash, otp_attempts, otp_locked, one_time)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    token, encrypted_content, created_at, expires_at,
                    False, otp_hash, 0, False, data.one_time,
                ),
            )
        conn.commit()
    finally:
        conn.close()

    return {
        "success": True,
        "token": token,
        "otp": otp,
        "link": f"{FRONTEND_VIEW_URL}?token={token}",
        "expires_at": expires_at.isoformat(),
    }


# ============================================================
# 파일 보안 링크 생성
# ============================================================

@app.post("/api/files")
async def create_file_link(
    file: UploadFile = File(...),
    expire_minutes: int = Form(60, ge=1, le=10080),
    one_time: bool = Form(True),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        allowed_str = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise HTTPException(
            status_code=400,
            detail=f"허용되지 않는 파일 형식입니다. (허용 확장자: {allowed_str})",
        )
    if not file.filename:
        raise HTTPException(status_code=400, detail="파일이 선택되지 않았습니다.")

    original_filename = Path(file.filename.replace("\\", "/")).name
    extension = Path(original_filename).suffix.lower()

    # 확장자를 먼저 검사해 불필요한 파일 읽기를 줄인다.
    if extension not in ALLOWED_EXTENSIONS:
        await file.close()
        raise HTTPException(
            status_code=415,
            detail="허용되지 않은 파일 형식입니다. (pdf, png, jpg, jpeg, txt, docx, xlsx만 가능)",
        )

    # 최대 크기를 초과한 파일 전체를 메모리에 올리지 않고 제한 크기+1만 읽는다.
    file_data = await file.read(MAX_FILE_SIZE + 1)
    await file.close()

    if len(file_data) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="파일 크기는 10MB 이하만 업로드할 수 있습니다.",
        )

    valid, reason = validate_file_signature(original_filename, file_data)
    if not valid:
        # 이 시점에는 파일을 디스크에 저장하지 않았으므로 uploads에 남지 않는다.
        raise HTTPException(status_code=415, detail=reason)

    token = secrets.token_urlsafe(32)
    otp = generate_otp()
    otp_hash = hash_otp(otp, token)

    safe_filename = f"{secrets.token_hex(32)}{extension}"
    file_path = UPLOAD_DIR / safe_filename

    created_at = datetime.now()
    expires_at = created_at + timedelta(minutes=expire_minutes)

    # 검증이 모두 통과한 파일만 암호화해서 디스크에 저장
    # 올바른 OTP 인증 후에만 복호화한다.
    encrypted_file_data = fernet.encrypt(file_data)
    file_path.write_bytes(encrypted_file_data)

    conn = None
    try:
        conn = get_connection()
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO links
                    (token, content, created_at, expires_at, viewed,
                     file_path, file_name, file_size, content_type,
                     otp_hash, otp_attempts, otp_locked, one_time)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    token, None, created_at, expires_at, False,
                    str(file_path), original_filename, len(file_data),
                    file.content_type, otp_hash, 0, False, one_time,
                ),
            )
        conn.commit()

    except Exception:
        if conn is not None:
            conn.rollback()
        try:
            file_path.unlink(missing_ok=True)
        except OSError:
            pass
        raise

    finally:
        if conn is not None:
            conn.close()

    return {
        "success": True,
        "token": token,
        "otp": otp,
        "link": f"{FRONTEND_VIEW_URL}?token={token}",
        "expires_at": expires_at.isoformat(),
    }


# ============================================================
# 링크 기본 접근
# ============================================================

@app.get("/api/links/{token}")
def get_link(token: str):
    raise HTTPException(status_code=401, detail="OTP 인증이 필요합니다.")


# ============================================================
# OTP 인증 + 일회용 열람
# ============================================================

@app.post("/api/links/{token}/access")
def access_link(token: str, data: OTPVerify):
    conn = get_connection()

    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, content, expires_at, viewed, file_path,
                       file_name, file_size, content_type,
                       otp_hash, otp_attempts, otp_locked, one_time
                FROM links
                WHERE token = %s
                FOR UPDATE
                """,
                (token,),
            )
            link = cur.fetchone()

            if link is None:
                conn.commit()
                raise HTTPException(status_code=404, detail="존재하지 않는 링크입니다.")

            (
                link_id, encrypted_content, expires_at, viewed, file_path,
                file_name, file_size, content_type, otp_hash, otp_attempts,
                otp_locked, one_time,
            ) = link

            if otp_locked:
                conn.commit()
                raise HTTPException(
                    status_code=429,
                    detail="OTP 입력 횟수를 초과했습니다. 링크가 잠겼습니다.",
                )

            if viewed:
                conn.commit()
                raise HTTPException(status_code=410, detail="이미 사용된 링크입니다.")

            if datetime.now() >= expires_at:
                if file_path and not delete_file_if_exists(file_path):
                    conn.commit()
                    raise HTTPException(
                        status_code=500,
                        detail="만료된 파일을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.",
                    )

                cur.execute("DELETE FROM links WHERE id = %s", (link_id,))
                conn.commit()
                raise HTTPException(status_code=410, detail="만료된 링크입니다.")

            if not verify_otp(data.otp, token, otp_hash):
                new_attempts = otp_attempts + 1

                if new_attempts >= MAX_OTP_ATTEMPTS:
                    cur.execute(
                        """
                        UPDATE links
                        SET otp_attempts = %s, otp_locked = TRUE
                        WHERE id = %s
                        """,
                        (new_attempts, link_id),
                    )
                    conn.commit()

                    if file_path:
                        delete_file_if_exists(file_path)

                    raise HTTPException(
                        status_code=429,
                        detail="OTP 입력 횟수를 5회 초과했습니다. 링크가 잠겼습니다.",
                    )

                cur.execute(
                    "UPDATE links SET otp_attempts = %s WHERE id = %s",
                    (new_attempts, link_id),
                )
                conn.commit()

                remaining = MAX_OTP_ATTEMPTS - new_attempts
                raise HTTPException(
                    status_code=401,
                    detail=f"OTP가 올바르지 않습니다. 남은 시도 횟수: {remaining}회",
                )

            # 파일 열람
            if file_path:
                path = resolve_file_path(file_path)

                if not path.exists():
                    conn.commit()
                    raise HTTPException(status_code=404, detail="파일을 찾을 수 없습니다.")

                encrypted_file_data = path.read_bytes()
                try:
                    file_data = fernet.decrypt(encrypted_file_data)
                except Exception:
                    conn.commit()
                    raise HTTPException(
                        status_code=500,
                        detail="파일 복호화에 실패했습니다. 암호화 키 설정을 확인해 주세요.",
                    )

                if one_time:
                    cur.execute("DELETE FROM links WHERE id = %s", (link_id,))
                    conn.commit()

                    try:
                        path.unlink(missing_ok=True)
                    except OSError as error:
                        print(f"열람 후 파일 삭제 실패: {path} / {error}")
                else:
                    conn.commit()

                return {
                    "success": True,
                    "type": "file",
                    "file_name": file_name,
                    "file_size": file_size,
                    "content_type": content_type,
                    "file_data": file_data.hex(),
                }

            # 텍스트 열람
            decrypted_content = decrypt_content(encrypted_content)
            if one_time:
                cur.execute("DELETE FROM links WHERE id = %s", (link_id,))
            conn.commit()

            return {
                "success": True,
                "type": "text",
                "content": decrypted_content,
            }

    except HTTPException:
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
