# OneLink - 백엔드

비밀번호, API 키, 중요 문서 등 민감한 정보를 1회성/시간 제한 보안 링크로 공유하는 웹 서비스의 백엔드입니다.

## 📁 주요 구성 파일
- `app.py`: Flask 기반의 메인 서버 애플리케이션, 라우팅(`POST /api/secrets`, `GET /s/<token>`), 백그라운드 만료 정리 로직 
- `db.py`: SQLite 데이터베이스 연결 관리 및 `secrets` 테이블 초기화(`init_db()`)
- `security.py`: Fernet 대칭키 암호화/복호화 모듈, `secrets` 기반 랜덤 식별자(URL-safe 토큰) 생성, `.env` 키 자동 발급 및 관리 로직
- `requirements.txt`: 백엔드 구동에 필요한 핵심 파이썬 패키지 목록(`flask`, `cryptography`, `python-dotenv` 등)
- `.env` (gitignore 적용): DB 연결 정보 및 대칭키 암호화를 위한 `ENCRYPTION_KEY` 환경변수 보관 파일 
- `uploads/` (gitignore 적용): 클라이언트로부터 전달받은 원본 파일이 Fernet으로 암호화되어 임시 저장되는 폴더
 
## 🗓️ 작업 현황

**11월 17일 작업 내역**
- **파일 업로드 암호화 저장 및 만료 데이터 자동 정리 연동**
  - 멀티파트 파일 업로드를 수용하도록 `POST /api/secrets` 통합 로직 작성
  - `uploads/` 폴더에 쌓이는 모든 파일 바이너리를 `security.py`의 Fernet 모듈을 통해 전체 암호화하여 저장
  - API 호출 시 `cleanup_expired_secrets()`가 백그라운드에서 선행 동작하여, 만료 시간이 지난 레코드와 디스크 내 파일을 일괄 삭제(`unlink`)하도록 파기 스케줄링 구현
- **프론트엔드 연동을 위한 백엔드 구조 개편 준비**
  - 링크 접속 시 즉시 다운로드가 발생하지 않고 HTML 화면(`view.html`)을 띄워주기 위한 `render_template` 기반 라우팅 분리 사전 작업 진행

**11월 5일 작업 내역**
- **REST API 엔드포인트 구현 및 1회 열람 트랜잭션 고도화**
  - 텍스트 생성 API(`POST /api/secrets`) 작성 및 JSON 데이터 파싱 로직 적용
  - 보안 정보 조회 API(`GET /s/<token>`) 작성 및 SQLite 행 단위 원자성 보장을 위한 `BEGIN IMMEDIATE` 트랜잭션 적용
  - `accessed`, `access_count`, `expires_at` 컬럼을 동시 검증하여 레이스 컨디션을 방어하는 엄격한 1회 열람·파기 로직 구현 완료

**10월 25일 작업 내역**
- **보안 모듈(`security.py`) 및 식별자 생성 로직 구축**
  - OWASP 세션 권고 수준의 256비트 엔트로피 난수 식별자(`secrets.token_urlsafe(32)`) 생성 로직 적용
  - `cryptography.fernet.Fernet`을 이용한 AES-128-CBC 기반 대칭키 암호화/복호화 함수 구축 (DB에 저장되는 텍스트 암호화)
  - 암호화 키 하드코딩 방지를 위해 `python-dotenv` 도입 및 `.env` 파일 누락 시 자동으로 새 대칭키를 발급하여 환경변수 파일에 기록하는 안전장치 구성

**10월 15일 작업 내역**
- **초기 서버 아키텍처 설계 및 DB 스키마 구성**
  - Flask 기반 최소 서버 구동 환경 세팅 및 라우팅 뼈대 작성
  - SQLite 데이터베이스 설계 및 수동 트랜잭션 제어를 위한 연결(`isolation_level=None`) 옵션 설정
  - `secrets` 테이블 구조(`id`, `token`, `encrypted_text`, `file_path`, `created_at`, `expires_at`, `accessed`, `access_count`) 초기화 모듈(`db.py`) 작성
 