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


# ==========================================
# 환경변수
# ==========================================

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")


# ==========================================
# FastAPI
# ==========================================

app = FastAPI(
    title="OneLink API",
    description="일회용 보안 링크 공유 서비스",
    version="0.5.0"
)


# ==========================================
# CORS 설정
# ==========================================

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


# ==========================================
# 파일 저장 폴더
# ==========================================

UPLOAD_DIR = Path("uploads")

UPLOAD_DIR.mkdir(
    exist_ok=True
)


# ==========================================
# 프론트엔드 View 주소
# ==========================================

FRONTEND_VIEW_URL = (
    "http://127.0.0.1:5500"
    "/프론트엔드/view.html"
)


# ==========================================
# OTP 최대 실패 횟수
# ==========================================

MAX_OTP_ATTEMPTS = 5


# ==========================================
# 요청 데이터
# ==========================================

class LinkCreate(BaseModel):
    content: str
    expire_minutes: int = 60


class OTPVerify(BaseModel):
    otp: str


# ==========================================
# DB 연결
# ==========================================

def get_connection():
    return psycopg.connect(
        DATABASE_URL
    )


# ==========================================
# OTP 생성
# ==========================================

def generate_otp():
    return f"{secrets.randbelow(1_000_000):06d}"


# ==========================================
# OTP 해시
# ==========================================

def hash_otp(
    otp: str,
    token: str
):
    return hashlib.sha256(
        f"{token}:{otp}".encode()
    ).hexdigest()


# ==========================================
# OTP 검증
# ==========================================

def verify_otp(
    otp: str,
    token: str,
    otp_hash: str
):

    # 숫자 6자리인지 확인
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


# ==========================================
# 기본 API
# ==========================================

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


# ==========================================
# 텍스트 보안 링크 생성
# ==========================================

@app.post("/api/links")
def create_link(
    data: LinkCreate
):

    # ======================================
    # 랜덤 토큰 생성
    # ======================================

    token = secrets.token_urlsafe(32)


    # ======================================
    # OTP 생성
    # ======================================

    otp = generate_otp()

    otp_hash = hash_otp(
        otp,
        token
    )


    # ======================================
    # 생성 시간
    # ======================================

    created_at = datetime.now()


    # ======================================
    # 만료 시간
    # ======================================

    expires_at = (
        created_at
        + timedelta(
            minutes=data.expire_minutes
        )
    )


    # ======================================
    # 민감정보 암호화
    # ======================================

    encrypted_content = encrypt_content(
        data.content
    )


    # ======================================
    # DB 연결
    # ======================================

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


    # ======================================
    # 프론트엔드 View 링크
    # ======================================

    view_link = (
        f"{FRONTEND_VIEW_URL}"
        f"?token={token}"
    )


    # ======================================
    # 결과
    # ======================================

    return {
        "success": True,
        "type": "text",
        "token": token,
        "link": view_link,
        "otp": otp,
        "expires_at": expires_at
    }


# ==========================================
# 파일 보안 링크 생성
# ==========================================

@app.post("/api/files")
async def create_file_link(
    file: UploadFile = File(...),
    expire_minutes: int = Form(60)
):

    # ======================================
    # 파일 존재 확인
    # ======================================

    if not file.filename:

        raise HTTPException(
            status_code=400,
            detail="파일이 선택되지 않았습니다."
        )


    # ======================================
    # 최대 파일 크기
    # ======================================

    MAX_FILE_SIZE = (
        10 * 1024 * 1024
    )


    # ======================================
    # 파일 읽기
    # ======================================

    file_data = await file.read()


    # ======================================
    # 파일 크기 확인
    # ======================================

    if len(file_data) > MAX_FILE_SIZE:

        raise HTTPException(
            status_code=413,
            detail="파일 크기는 10MB 이하만 업로드할 수 있습니다."
        )


    # ======================================
    # 랜덤 토큰 생성
    # ======================================

    token = secrets.token_urlsafe(32)


    # ======================================
    # OTP 생성
    # ======================================

    otp = generate_otp()

    otp_hash = hash_otp(
        otp,
        token
    )


    # ======================================
    # 원본 파일명
    # ======================================

    original_filename = Path(
        file.filename
    ).name


    # ======================================
    # 확장자
    # ======================================

    extension = Path(
        original_filename
    ).suffix


    # ======================================
    # 서버 저장용 랜덤 파일명
    # ======================================

    safe_filename = (
        f"{secrets.token_hex(32)}"
        f"{extension}"
    )


    # ======================================
    # 파일 경로
    # ======================================

    file_path = (
        UPLOAD_DIR
        / safe_filename
    )


    # ======================================
    # 파일 저장
    # ======================================

    with open(
        file_path,
        "wb"
    ) as buffer:

        buffer.write(
            file_data
        )


    # ======================================
    # 시간 계산
    # ======================================

    created_at = datetime.now()

    expires_at = (
        created_at
        + timedelta(
            minutes=expire_minutes
        )
    )


    # ======================================
    # DB 저장
    # ======================================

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

        # DB 저장 실패 시
        # 실제 파일도 삭제

        if file_path.exists():
            file_path.unlink()

        raise

    finally:

        conn.close()


    # ======================================
    # 프론트엔드 View 링크
    # ======================================

    view_link = (
        f"{FRONTEND_VIEW_URL}"
        f"?token={token}"
    )


    # ======================================
    # 결과
    # ======================================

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


# ==========================================
# 기존 GET 열람 차단
# ==========================================

@app.get("/api/links/{token}")
def get_link(
    token: str
):

    raise HTTPException(
        status_code=401,
        detail="OTP 인증이 필요합니다."
    )


# ==========================================
# OTP 인증 후 보안 링크 열람
# ==========================================

@app.post("/api/links/{token}/access")
def access_link(
    token: str,
    data: OTPVerify
):

    conn = get_connection()

    try:

        with conn.cursor() as cur:

            # ==================================
            # 링크 조회
            # ==================================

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


            # ==================================
            # 링크 없음
            # ==================================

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


            # ==================================
            # OTP 잠금 확인
            # ==================================

            if otp_locked:

                raise HTTPException(
                    status_code=429,
                    detail=(
                        "OTP 입력 횟수를 초과했습니다. "
                        "링크가 잠겼습니다."
                    )
                )


            # ==================================
            # 이미 사용된 링크
            # ==================================

            if viewed:

                raise HTTPException(
                    status_code=410,
                    detail="이미 사용된 링크입니다."
                )


            # ==================================
            # 만료 확인
            # ==================================

            if datetime.now() > expires_at:

                cur.execute(
                    """
                    DELETE FROM links
                    WHERE id = %s
                    """,
                    (link_id,)
                )

                conn.commit()


                # 파일도 삭제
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


            # ==================================
            # OTP 확인
            # ==================================

            if not verify_otp(
                data.otp,
                token,
                otp_hash
            ):

                new_attempts = (
                    otp_attempts + 1
                )


                # ==================================
                # 5회 실패 → 잠금
                # ==================================

                if new_attempts >= MAX_OTP_ATTEMPTS:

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


                    raise HTTPException(
                        status_code=429,
                        detail=(
                            "OTP 입력 횟수를 "
                            "5회 초과했습니다. "
                            "링크가 잠겼습니다."
                        )
                    )


                # ==================================
                # 실패 횟수 저장
                # ==================================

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
                        "OTP가 올바르지 않습니다. "
                        f"남은 시도 횟수: {remaining}회"
                    )
                )


            # ==================================
            # OTP 인증 성공
            # ==================================

            # ==================================
            # 파일 링크
            # ==================================

            if file_path:

                path = Path(
                    file_path
                )


                # 실제 파일 확인
                if not path.exists():

                    raise HTTPException(
                        status_code=404,
                        detail="파일을 찾을 수 없습니다."
                    )


                # 파일 읽기
                with open(
                    path,
                    "rb"
                ) as f:

                    file_data = f.read()


                # DB 삭제
                cur.execute(
                    """
                    DELETE FROM links
                    WHERE id = %s
                    """,
                    (link_id,)
                )


                conn.commit()


                # 실제 파일 삭제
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


            # ==================================
            # 텍스트 링크
            # ==================================

            decrypted_content = decrypt_content(
                encrypted_content
            )


            # ==================================
            # 1회 열람 후 DB 삭제
            # ==================================

            cur.execute(
                """
                DELETE FROM links
                WHERE id = %s
                """,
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