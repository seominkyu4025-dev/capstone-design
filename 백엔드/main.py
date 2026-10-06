from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import secrets
from datetime import datetime, timedelta

app = FastAPI(
    title="OneLink API",
    description="일회용 보안 링크 공유 서비스",
    version="0.1.0"
)

# 프론트엔드와 통신 허용
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5500",
        "http://127.0.0.1:5500"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 링크 저장소
links = {}

# 이미 사용되거나 만료된 토큰
used_tokens = set()


# 링크 생성 요청 데이터
class LinkCreate(BaseModel):
    content: str
    expire_minutes: int = 60


# 서버 상태 확인
@app.get("/")
def root():
    return {
        "service": "OneLink",
        "status": "running"
    }


# 서버 Health Check
@app.get("/health")
def health():
    return {
        "status": "ok"
    }


# 보안 링크 생성
@app.post("/api/links")
def create_link(data: LinkCreate):

    token = secrets.token_urlsafe(32)

    expires_at = (
        datetime.now()
        + timedelta(minutes=data.expire_minutes)
    )

    links[token] = {
        "content": data.content,
        "created_at": datetime.now(),
        "expires_at": expires_at
    }

    return {
        "success": True,
        "token": token,
        "link": f"http://127.0.0.1:8000/api/links/{token}",
        "expires_at": expires_at
    }


# 보안 링크 열람
@app.get("/api/links/{token}")
def get_link(token: str):

    # 이미 사용된 토큰
    if token in used_tokens:
        raise HTTPException(
            status_code=410,
            detail="이미 사용된 링크입니다."
        )

    # 존재하지 않는 토큰
    if token not in links:
        raise HTTPException(
            status_code=404,
            detail="존재하지 않는 링크입니다."
        )

    link = links[token]

    # 만료 확인
    if datetime.now() > link["expires_at"]:

        del links[token]
        used_tokens.add(token)

        raise HTTPException(
            status_code=410,
            detail="만료된 링크입니다."
        )

    # 내용 가져오기
    content = link["content"]

    # 1회 열람 후 삭제
    del links[token]
    used_tokens.add(token)

    return {
        "success": True,
        "content": content
    }