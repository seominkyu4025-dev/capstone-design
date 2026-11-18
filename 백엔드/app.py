import io
import secrets
from datetime import datetime, timedelta
from pathlib import Path
from flask import Flask, request, jsonify, send_file
from db import init_db, get_db_connection
from security import (
    generate_token,
    encrypt_text,
    decrypt_text,
    encrypt_file,
    decrypt_file,
)

app = Flask(__name__)
app.json.ensure_ascii = False

# 암호화된 파일이 저장될 uploads 폴더 생성
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


# =========================================================
# 단계 9: 만료 데이터 및 파일 자동 정리 함수
# =========================================================
def cleanup_expired_secrets() -> int:
    """만료 시각(expires_at)이 지난 파일과 DB 레코드를 삭제합니다."""
    now_iso = datetime.now().isoformat()
    conn = get_db_connection()
    deleted_count = 0

    try:
        conn.execute("BEGIN IMMEDIATE")
        rows = conn.execute(
            "SELECT id, file_path FROM secrets WHERE expires_at <= ?",
            (now_iso,)
        ).fetchall()

        for row in rows:
            if row["file_path"]:
                # "실제경로|원본파일명" 형태에서 실제경로 추출 후 파일 삭제
                saved_path_str = row["file_path"].split("|")[0]
                Path(saved_path_str).unlink(missing_ok=True)

            conn.execute("DELETE FROM secrets WHERE id = ?", (row["id"],))
            deleted_count += 1

        conn.execute("COMMIT")
    except Exception as e:
        conn.execute("ROLLBACK")
        print(f"[정리 오류] {e}")
    finally:
        conn.close()

    return deleted_count


@app.route("/", methods=["GET"])
def index():
    return jsonify({
        "service": "OneLink",
        "status": "running",
        "step": "5~6. 파일 업로드/DB 매핑 및 만료 정리 완료"
    }), 200


@app.route("/health/db", methods=["GET"])
def check_db():
    conn = get_db_connection()
    try:
        row = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='secrets'"
        ).fetchone()
        if row:
            return jsonify({"db_status": "connected", "table": row["name"]}), 200
        return jsonify({"db_status": "table_not_found"}), 500
    finally:
        conn.close()


# =========================================================
# 단계 5 & 8: POST /api/secrets (텍스트 + 파일 업로드 통합)
# =========================================================
@app.route("/api/secrets", methods=["POST"])
def create_secret():
    # 요청 시마다 만료된 데이터 선제 정리
    cleanup_expired_secrets()

    # 1. JSON 요청인지 Form(파일 업로드) 요청인지 구분
    if request.is_json:
        data = request.get_json(silent=True) or {}
        plain_text = data.get("text", "").strip()
        expire_minutes = int(data.get("expire_minutes", 60))
        uploaded_file = None
    else:
        plain_text = request.form.get("text", "").strip()
        expire_minutes = int(request.form.get("expire_minutes", 60))
        uploaded_file = request.files.get("file")

    if not plain_text and (not uploaded_file or not uploaded_file.filename):
        return jsonify({"error": "공유할 텍스트(text) 또는 파일(file)을 보내주세요."}), 400

    token = generate_token()
    created_at = datetime.now()
    expires_at = created_at + timedelta(minutes=expire_minutes)

    encrypted_text = encrypt_text(plain_text) if plain_text else None
    db_file_path = None
    actual_saved_path = None

    # 2. 파일이 첨부된 경우 암호화하여 uploads 폴더에 저장
    if uploaded_file and uploaded_file.filename:
        original_name = Path(uploaded_file.filename).name
        ext = Path(original_name).suffix.lower()
        safe_filename = f"{secrets.token_hex(16)}{ext}"
        actual_saved_path = UPLOAD_DIR / safe_filename

        file_bytes = uploaded_file.read()
        if not file_bytes:
            return jsonify({"error": "빈 파일은 업로드할 수 없습니다."}), 400

        # 파일 내용을 Fernet으로 암호화하여 디스크에 기록
        actual_saved_path.write_bytes(encrypt_file(file_bytes))
        # 다운로드 시 원본 파일명을 복원하기 위해 "저장경로|원본파일명" 형태로 저장
        db_file_path = f"{actual_saved_path}|{original_name}"

    # 3. DB 저장
    conn = get_db_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        conn.execute(
            """
            INSERT INTO secrets (
                token, encrypted_text, file_path, created_at, expires_at, accessed, access_count
            ) VALUES (?, ?, ?, ?, ?, 0, 0)
            """,
            (
                token,
                encrypted_text,
                db_file_path,
                created_at.isoformat(),
                expires_at.isoformat(),
            ),
        )
        conn.execute("COMMIT")
    except Exception as e:
        conn.execute("ROLLBACK")
        if actual_saved_path:
            actual_saved_path.unlink(missing_ok=True)
        return jsonify({"error": f"DB 저장 실패: {str(e)}"}), 500
    finally:
        conn.close()

    return jsonify({
        "success": True,
        "type": "file" if db_file_path else "text",
        "token": token,
        "link": f"http://127.0.0.1:5000/s/{token}",
        "expires_at": expires_at.isoformat()
    }), 201


# =========================================================
# 단계 6, 7 & 8: GET /s/<token> (1회 열람·파일 다운로드·즉시 파기)
# =========================================================
@app.route("/s/<token>", methods=["GET"])
def get_secret(token: str):
    cleanup_expired_secrets()
    now_iso = datetime.now().isoformat()
    conn = get_db_connection()

    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT * FROM secrets WHERE token = ?",
            (token,)
        ).fetchone()

        if row is None:
            conn.execute("ROLLBACK")
            return jsonify({"error": "존재하지 않는 링크입니다."}), 404

        if now_iso >= row["expires_at"]:
            if row["file_path"]:
                Path(row["file_path"].split("|")[0]).unlink(missing_ok=True)
            conn.execute("DELETE FROM secrets WHERE id = ?", (row["id"],))
            conn.execute("COMMIT")
            return jsonify({"error": "유효기간이 만료된 링크입니다."}), 410

        if row["accessed"] == 1 or row["access_count"] >= 1:
            conn.execute("ROLLBACK")
            return jsonify({"error": "이미 1회 열람되어 폐기된 링크입니다."}), 410

        # A. 파일이 저장된 링크인 경우: 복호화 후 파일 다운로드 응답 및 즉시 삭제
        if row["file_path"]:
            saved_path_str, original_name = row["file_path"].split("|", 1)
            saved_path = Path(saved_path_str)

            if not saved_path.exists():
                conn.execute("ROLLBACK")
                return jsonify({"error": "서버에서 파일을 찾을 수 없습니다."}), 404

            decrypted_bytes = decrypt_file(saved_path.read_bytes())

            # 1회 열람 상태 갱신 및 경로 파기
            conn.execute(
                """
                UPDATE secrets
                SET accessed = 1,
                    access_count = access_count + 1,
                    file_path = NULL
                WHERE id = ?
                """,
                (row["id"],)
            )
            conn.execute("COMMIT")

            # 디스크에서 암호화된 파일 즉시 삭제
            saved_path.unlink(missing_ok=True)

            return send_file(
                io.BytesIO(decrypted_bytes),
                as_attachment=True,
                download_name=original_name,
            )

        # B. 텍스트가 저장된 링크인 경우
        decrypted_text = decrypt_text(row["encrypted_text"])

        conn.execute(
            """
            UPDATE secrets
            SET accessed = 1,
                access_count = access_count + 1,
                encrypted_text = NULL
            WHERE id = ?
            """,
            (row["id"],)
        )
        conn.execute("COMMIT")

        return jsonify({
            "success": True,
            "text": decrypted_text,
            "access_count": row["access_count"] + 1,
            "notice": "이 정보는 1회 열람되어 서버에서 파기되었습니다."
        }), 200

    except Exception as e:
        conn.execute("ROLLBACK")
        return jsonify({"error": f"열람 처리 중 오류: {str(e)}"}), 500
    finally:
        conn.close()


if __name__ == "__main__":
    init_db()
    app.run(host="127.0.0.1", port=5000, debug=True)

    