from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import psycopg
from dotenv import load_dotenv
import os
import secrets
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
    version="0.4.0"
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
# 요청 데이터
# ==========================================

class LinkCreate(BaseModel):

    content: str

    expire_minutes: int = 60


# ==========================================
# DB 연결
# ==========================================

def get_connection():

    return psycopg.connect(
        DATABASE_URL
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

    # 랜덤 토큰 생성
    token = secrets.token_urlsafe(32)


    # 생성 시간
    created_at = datetime.now()


    # 만료 시간
    expires_at = (
        created_at
        + timedelta(
            minutes=data.expire_minutes
        )
    )


    # 민감정보 암호화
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
                    viewed
                )
                VALUES
                (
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
                    False
                )
            )


        conn.commit()


    finally:

        conn.close()


    # ⭐ 프론트엔드 view.html 주소
    view_link = (
        f"{FRONTEND_VIEW_URL}"
        f"?token={token}"
    )


    return {

        "success": True,

        "type": "text",

        "token": token,

        "link": view_link,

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
    # 토큰 생성
    # ======================================

    token = secrets.token_urlsafe(32)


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
                    content_type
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
                    file.content_type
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
    # ⭐ 프론트엔드 View 링크
    # ======================================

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

        "expires_at": expires_at

    }


# ==========================================
# 보안 링크 열람
# ==========================================

@app.get("/api/links/{token}")
def get_link(
    token: str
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
                    content_type
                FROM links
                WHERE token = %s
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
                content_type
            ) = link


            # ==================================
            # 이미 사용됨
            # ==================================

            if viewed:

                raise HTTPException(
                    status_code=410,
                    detail="이미 사용된 링크입니다."
                )


            # ==================================
            # 만료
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


                # 파일 삭제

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

                path.unlink()


                return {

                    "success": True,

                    "type": "file",

                    "file_name": file_name,

                    "file_size": file_size,

                    "content_type": content_type,

                    "file_data":
                        file_data.hex()

                }


            # ==================================
            # 텍스트 링크
            # ==================================

            decrypted_content = decrypt_content(
                    encrypted_content
                )


            # 1회 열람 후 삭제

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

            "content":
                decrypted_content

        }


    finally:

        conn.close()