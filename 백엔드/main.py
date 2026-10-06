from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import psycopg
from dotenv import load_dotenv
import os
import secrets
from datetime import datetime, timedelta

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

app = FastAPI(
    title="OneLink API",
    description="일회용 보안 링크 공유 서비스",
    version="0.2.0"
)




# 요청 데이터
class LinkCreate(BaseModel):
    content: str
    expire_minutes: int = 60


# DB 연결 함수
def get_connection():
    return psycopg.connect(DATABASE_URL)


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


# 보안 링크 생성
@app.post("/api/links")
def create_link(data: LinkCreate):

    # 안전한 랜덤 토큰 생성
    token = secrets.token_urlsafe(32)

    # 만료 시간 계산
    created_at = datetime.now()
    expires_at = created_at + timedelta(
        minutes=data.expire_minutes
    )

    # PostgreSQL 연결
    conn = get_connection()

    try:
        with conn.cursor() as cur:

            cur.execute(
                """
                INSERT INTO links
                (token, content, created_at, expires_at, viewed)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (
                    token,
                    data.content,
                    created_at,
                    expires_at,
                    False
                )
            )

        conn.commit()

    finally:
        conn.close()

    return {
        "success": True,
        "token": token,
        "link": f"http://127.0.0.1:8000/view?token={token}",
        "expires_at": expires_at
    }


# 보안 링크 열람
@app.get("/api/links/{token}")
def get_link(token: str):

    conn = get_connection()

    try:
        with conn.cursor() as cur:

            # 토큰 조회
            cur.execute(
                """
                SELECT id, content, expires_at, viewed
                FROM links
                WHERE token = %s
                """,
                (token,)
            )

            link = cur.fetchone()

            # 존재하지 않는 링크
            if link is None:
                raise HTTPException(
                    status_code=404,
                    detail="존재하지 않는 링크입니다."
                )

            link_id, content, expires_at, viewed = link

            # 이미 사용된 링크
            if viewed:
                raise HTTPException(
                    status_code=410,
                    detail="이미 사용된 링크입니다."
                )

            # 만료된 링크
            if datetime.now() > expires_at:

                cur.execute(
                    """
                    DELETE FROM links
                    WHERE id = %s
                    """,
                    (link_id,)
                )

                conn.commit()

                raise HTTPException(
                    status_code=410,
                    detail="만료된 링크입니다."
                )

            # 1회 열람 처리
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
            "content": content
        }

    finally:
        conn.close()