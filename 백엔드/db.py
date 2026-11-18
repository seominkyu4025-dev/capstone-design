import sqlite3
from pathlib import Path

# 프로젝트 폴더 내 onelink.db 파일 경로 설정
BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "onelink.db"


def get_db_connection() -> sqlite3.Connection:
    """
    SQLite 데이터베이스 연결 객체를 반환합니다.
    - isolation_level=None: 수동 트랜잭션(BEGIN / COMMIT / ROLLBACK) 제어 활성화
    - row_factory=sqlite3.Row: 컬럼명으로 데이터 접근 가능 (예: row["token"])
    """
    conn = sqlite3.connect(DB_PATH, isolation_level=None)
    conn.row_factory = sqlite3.Row
    return conn

  
def init_db() -> None:
    """
    서버 시작 시 secrets 테이블이 없으면 생성합니다.
    DB 초안: secrets(id, token, encrypted_text, file_path, created_at, expires_at, accessed, access_count)
    """
    conn = get_db_connection()
    try:
        conn.execute("BEGIN")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS secrets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                token TEXT UNIQUE NOT NULL,
                encrypted_text TEXT,
                file_path TEXT,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                accessed INTEGER NOT NULL DEFAULT 0,
                access_count INTEGER NOT NULL DEFAULT 0
            )
            """
        )
        conn.execute("COMMIT")
        print(f"[DB] SQLite 연결 및 'secrets' 테이블 준비 완료: {DB_PATH}")
    except Exception as e:
        conn.execute("ROLLBACK")
        print(f"[DB 오류] 테이블 초기화 실패: {e}")
        raise
    finally:
        conn.close()

