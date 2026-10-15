from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import psycopg
from dotenv import load_dotenv
import os
import secrets
import hashlib
import hmac
from datetime import datetime, timedelta
from pathlib import Path

from 백엔드.crypto import encrypt_content, decrypt_content


# ============================================================
# 환경변수
# ============================================================

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")


# ============================================================
# FastAPI
# ============================================================

app = FastAPI(
    title="OneLink API",
    description="일회용 보안 링크 공유 서비스",
    version="0.5.0"
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# 기본 설정
# ============================================================

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

FRONTEND_VIEW_URL = (
    "http://127.0.0.1:5500"
    "/프론트엔드/view.html"
)

MAX_OTP_ATTEMPTS = 5


# ============================================================
# Pydantic 모델
# ============================================================

class LinkCreate(BaseModel):
    content: str
    expire_minutes: int = 60


class OTPVerify(BaseModel):
    otp: str


# ============================================================
# DB 연결
# ============================================================

def get_connection():
    return psycopg.connect(DATABASE_URL)


# ============================================================
# OTP 생성
# ============================================================

def generate_otp():
    return f"{secrets.randbelow(1_000_000):06d}"


# ============================================================
# OTP 해시
# ============================================================

def hash_otp(otp: str, token: str):
    return hashlib.sha256(
        f"{token}:{otp}".encode()
    ).hexdigest()


# ============================================================
# OTP 검증
# ============================================================

def verify_otp(otp: str, token: str, otp_hash: str):

    if not otp.isdigit():
        return False

    if len(otp) != 6:
        return False

    calculated_hash = hash_otp(
        otp,
        token
    )

    return hmac.compare_digest(
        calculated_hash,
        otp_hash
    )


# ============================================================
# 기본 API
# ============================================================

@app.get("/")
def root():

    return {
        "service": "OneLink",
        "status": "running"
    }


@app.get("/health")
def health():

    return {
        "status": "ok"
    }


# ============================================================
# 텍스트 보안 링크 생성
# ============================================================

@app.post("/api/links")
def create_link(data: LinkCreate):

    token = secrets.token_urlsafe(32)

    otp = generate_otp()

    otp_hash = hash_otp(
        otp,
        token
    )

    created_at = datetime.now()

    expires_at = (
        created_at
        + timedelta(
            minutes=data.expire_minutes
        )
    )

    encrypted_content = encrypt_content(
        data.content
    )

    conn = get_connection()

    try:

        with conn.cursor() as cur:

            cur.execute(
                """
                INSERT INTO links
                (
                    token,
                    content,
                    created_at,
                    expires_at,
                    viewed,
                    otp_hash,
                    otp_attempts,
                    otp_locked
                )
                VALUES
                (
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s
                )
                """,
                (
                    token,
                    encrypted_content,
                    created_at,
                    expires_at,
                    False,
                    otp_hash,
                    0,
                    False
                )
            )

        conn.commit()

    finally:

        conn.close()


    view_link = (
        f"{FRONTEND_VIEW_URL}"
        f"?token={token}"
    )


    return {
        "success": True,
        "type": "text",
        "token": token,
        "link": view_link,
        "otp": otp,
        "expires_at": expires_at
    }


# ============================================================
# 파일 보안 링크 생성
# ============================================================

@app.post("/api/files")
async def create_file_link(
    file: UploadFile = File(...),
    expire_minutes: int = Form(60)
):

    # --------------------------------------------------------
    # 파일 존재 확인
    # --------------------------------------------------------

    if not file.filename:

        raise HTTPException(
            status_code=400,
            detail="파일이 선택되지 않았습니다."
        )


    # --------------------------------------------------------
    # 최대 파일 크기
    # --------------------------------------------------------

    MAX_FILE_SIZE = 10 * 1024 * 1024

    file_data = await file.read()


    if len(file_data) > MAX_FILE_SIZE:

        raise HTTPException(
            status_code=413,
            detail="파일 크기는 10MB 이하만 업로드할 수 있습니다."
        )


    # --------------------------------------------------------
    # 토큰 / OTP 생성
    # --------------------------------------------------------

    token = secrets.token_urlsafe(32)

    otp = generate_otp()

    otp_hash = hash_otp(
        otp,
        token
    )


    # --------------------------------------------------------
    # 파일명 처리
    # --------------------------------------------------------

    original_filename = Path(
        file.filename
    ).name

    extension = Path(
        original_filename
    ).suffix


    safe_filename = (
        f"{secrets.token_hex(32)}"
        f"{extension}"
    )


    file_path = (
        UPLOAD_DIR
        / safe_filename
    )


    # --------------------------------------------------------
    # 실제 파일 저장
    # --------------------------------------------------------

    with open(
        file_path,
        "wb"
    ) as buffer:

        buffer.write(
            file_data
        )


    # --------------------------------------------------------
    # 시간 계산
    # --------------------------------------------------------

    created_at = datetime.now()

    expires_at = (
        created_at
        + timedelta(
            minutes=expire_minutes
        )
    )


    # --------------------------------------------------------
    # DB 저장
    # --------------------------------------------------------

    conn = get_connection()

    try:

        with conn.cursor() as cur:

            cur.execute(
                """
                INSERT INTO links
                (
                    token,
                    content,
                    created_at,
                    expires_at,
                    viewed,
                    file_path,
                    file_name,
                    file_size,
                    content_type,
                    otp_hash,
                    otp_attempts,
                    otp_locked
                )
                VALUES
                (
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s,
                    %s
                )
                """,
                (
                    token,
                    None,
                    created_at,
                    expires_at,
                    False,
                    str(file_path),
                    original_filename,
                    len(file_data),
                    file.content_type,
                    otp_hash,
                    0,
                    False
                )
            )

        conn.commit()


    except Exception:

        if file_path.exists():
            file_path.unlink()

        raise


    finally:

        conn.close()


    # --------------------------------------------------------
    # 링크 생성
    # --------------------------------------------------------

    view_link = (
        f"{FRONTEND_VIEW_URL}"
        f"?token={token}"
    )


    return {
        "success": True,
        "type": "file",
        "token": token,
        "file_name": original_filename,
        "file_size": len(file_data),
        "content_type": file.content_type,
        "link": view_link,
        "otp": otp,
        "expires_at": expires_at
    }


# ============================================================
# 링크 기본 접근
# ============================================================

@app.get("/api/links/{token}")
def get_link(token: str):

    raise HTTPException(
        status_code=401,
        detail="OTP 인증이 필요합니다."
    )


# ============================================================
# OTP 인증 + 일회용 열람
# ============================================================

@app.post("/api/links/{token}/access")
def access_link(
    token: str,
    data: OTPVerify
):

    conn = get_connection()

    try:

        with conn.cursor() as cur:

            # ------------------------------------------------
            # 링크 조회
            # ------------------------------------------------

            cur.execute(
                """
                SELECT
                    id,
                    content,
                    expires_at,
                    viewed,
                    file_path,
                    file_name,
                    file_size,
                    content_type,
                    otp_hash,
                    otp_attempts,
                    otp_locked
                FROM links
                WHERE token = %s
                FOR UPDATE
                """,
                (token,)
            )


            link = cur.fetchone()


            # ------------------------------------------------
            # 링크 없음
            # ------------------------------------------------

            if link is None:

                raise HTTPException(
                    status_code=404,
                    detail="존재하지 않는 링크입니다."
                )


            (
                link_id,
                encrypted_content,
                expires_at,
                viewed,
                file_path,
                file_name,
                file_size,
                content_type,
                otp_hash,
                otp_attempts,
                otp_locked
            ) = link


            # ------------------------------------------------
            # 이미 잠긴 링크
            # ------------------------------------------------

            if otp_locked:

                raise HTTPException(
                    status_code=429,
                    detail="OTP 입력 횟수를 초과했습니다. 링크가 잠겼습니다."
                )


            # ------------------------------------------------
            # 이미 사용된 링크
            # ------------------------------------------------

            if viewed:

                raise HTTPException(
                    status_code=410,
                    detail="이미 사용된 링크입니다."
                )


            # ------------------------------------------------
            # 만료 확인
            # ------------------------------------------------

            if datetime.now() > expires_at:

                cur.execute(
                    "DELETE FROM links WHERE id = %s",
                    (link_id,)
                )

                conn.commit()


                if file_path:

                    path = Path(
                        file_path
                    )

                    if path.exists():
                        path.unlink()


                raise HTTPException(
                    status_code=410,
                    detail="만료된 링크입니다."
                )


            # ------------------------------------------------
            # OTP 검증
            # ------------------------------------------------

            if not verify_otp(
                data.otp,
                token,
                otp_hash
            ):

                new_attempts = (
                    otp_attempts + 1
                )


                # =================================================
                # OTP 5회 실패
                # =================================================

                if new_attempts >= MAX_OTP_ATTEMPTS:

                    # ---------------------------------------------
                    # DB 잠금
                    # ---------------------------------------------

                    cur.execute(
                        """
                        UPDATE links
                        SET
                            otp_attempts = %s,
                            otp_locked = TRUE
                        WHERE id = %s
                        """,
                        (
                            new_attempts,
                            link_id
                        )
                    )

                    conn.commit()


                    # =================================================
                    # 실제 파일 삭제 - 디버깅 로그 포함
                    # =================================================

                    if file_path:

                        path = Path(
                            file_path
                        )

                        print("")
                        print("====================================")
                        print("OTP 5회 실패 - 파일 삭제 시도")
                        print("DB 파일 경로:", file_path)
                        print("Path 객체:", path)
                        print("현재 작업 폴더:", Path.cwd())
                        print("절대 경로:", path.resolve())
                        print("파일 존재 여부:", path.exists())
                        print("====================================")


                        if path.exists():

                            try:

                                path.unlink()

                                print(
                                    "✅ 파일 삭제 완료!"
                                )

                            except Exception as delete_error:

                                print(
                                    "❌ 파일 삭제 실패!"
                                )

                                print(
                                    "삭제 오류:",
                                    delete_error
                                )

                        else:

                            print(
                                "❌ 파일이 존재하지 않습니다!"
                            )

                    else:

                        print(
                            "⚠️ DB에 file_path가 없습니다."
                        )


                    print(
                        "===================================="
                    )
                    print("")


                    raise HTTPException(
                        status_code=429,
                        detail="OTP 입력 횟수를 5회 초과했습니다. 링크가 잠겼습니다."
                    )


                # ------------------------------------------------
                # OTP 1~4회 실패
                # ------------------------------------------------

                cur.execute(
                    """
                    UPDATE links
                    SET otp_attempts = %s
                    WHERE id = %s
                    """,
                    (
                        new_attempts,
                        link_id
                    )
                )

                conn.commit()


                remaining = (
                    MAX_OTP_ATTEMPTS
                    - new_attempts
                )


                raise HTTPException(
                    status_code=401,
                    detail=(
                        f"OTP가 올바르지 않습니다. "
                        f"남은 시도 횟수: {remaining}회"
                    )
                )


            # =================================================
            # 파일 열람
            # =================================================

            if file_path:

                path = Path(
                    file_path
                )


                # ------------------------------------------------
                # 파일 존재 확인
                # ------------------------------------------------

                if not path.exists():

                    raise HTTPException(
                        status_code=404,
                        detail="파일을 찾을 수 없습니다."
                    )


                # ------------------------------------------------
                # 파일 읽기
                # ------------------------------------------------

                with open(
                    path,
                    "rb"
                ) as f:

                    file_data = f.read()


                # ------------------------------------------------
                # DB 삭제
                # ------------------------------------------------

                cur.execute(
                    "DELETE FROM links WHERE id = %s",
                    (link_id,)
                )

                conn.commit()


                # ------------------------------------------------
                # 실제 파일 삭제
                # ------------------------------------------------

                if path.exists():

                    path.unlink()


                return {
                    "success": True,
                    "type": "file",
                    "file_name": file_name,
                    "file_size": file_size,
                    "content_type": content_type,
                    "file_data": file_data.hex()
                }


            # =================================================
            # 텍스트 열람
            # =================================================

            decrypted_content = decrypt_content(
                encrypted_content
            )


            # ------------------------------------------------
            # DB 삭제
            # ------------------------------------------------

            cur.execute(
                "DELETE FROM links WHERE id = %s",
                (link_id,)
            )

            conn.commit()


            return {
                "success": True,
                "type": "text",
                "content": decrypted_content
            }


    finally:

        conn.close()