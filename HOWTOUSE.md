
# OneLink 개발 가이드

## 1. 프로젝트 소개

OneLink는 OTP 인증과 파일 암호화를 이용한 일회용 보안 파일 공유 시스템이다.

### 주요 기능
- 파일 업로드 및 암호화
- 보안 링크 생성
- OTP 인증
- 1회 열람 및 시간 만료
- 만료된 파일 자동 삭제
- 보안 이벤트 기록
- PostgreSQL 데이터 관리

## 2. 프로젝트 구조

```text
capstone-design/
├── 백엔드/
│   ├── main.py
│   ├── database.py
│   ├── crypto.py
│   ├── audit_log.py
│   ├── cleanup.py
│   ├── file_validator.py
│   ├── rate_limiter.py
│   ├── notification.py
│   └── requirements.txt
├── uploads/
├── 프론트엔드/
│   ├── index.html
│   ├── style.css
│   └── script.js
└── README.md
```

## 3. Python 파일별 역할

- `main.py`
  - FastAPI 서버 실행 및 API 요청 처리
  - 각 기능 연결 및 관리

- `database.py`
  - PostgreSQL 데이터베이스 연결
  - DB 세션 및 테이블 관리

- `crypto.py`
  - 파일 암호화 및 복호화
  - 암호화 키 관리

- `audit_log.py`
  - 보안 이벤트 기록
  - OTP 성공 및 실패 기록
  - 링크 생성, 다운로드, 삭제 이력 저장

- `cleanup.py`
  - 만료된 링크 확인
  - 만료된 파일 자동 삭제
  - DB 만료 상태 갱신

- `file_validator.py`
  - 파일 확장자 및 크기 검사
  - MIME 타입 검증

- `rate_limiter.py`
  - API 요청 횟수 제한
  - OTP 무차별 대입 공격 방지

- `notification.py`
  - 링크 만료 및 파일 삭제 관련 알림

※ 위 파일 중 일부는 추가 구현 예정이며 실제 프로젝트 구조에 맞춰 관리한다.

## 4. 서버 실행 방법

### 4-1. PostgreSQL 실행

- Windows 검색창에서 `services.msc` 실행
- PostgreSQL 서비스 확인
- 서비스 상태가 실행 중인지 확인

### 4-2. 백엔드 폴더 이동

```powershell
cd 백엔드
```

### 4-3. 라이브러리 설치

```powershell
pip install -r requirements.txt
```

### 4-4. FastAPI 서버 실행

```powershell
python -m uvicorn main:app --reload
```

정상 실행 시 다음 메시지가 표시된다.

```text
INFO: Uvicorn running on http://127.0.0.1:8000
INFO: Application startup complete.
```

### 4-5. API 문서 접속

- Swagger UI: http://127.0.0.1:8000/docs

### 4-6. 서버 종료

```text
Ctrl + C
```

## 5. 프론트엔드 실행 방법

- VS Code에서 `프론트엔드/index.html` 열기
- Live Server 실행
- 브라우저에서 접속

```text
http://127.0.0.1:5500/
```

백엔드 API 주소:

```javascript
const API_BASE_URL = "http://127.0.0.1:8000";
```

## 6. GitHub 사용 명령어

### 현재 브랜치 확인

```bash
git branch
```

### main 브랜치 이동

```bash
git switch main
```

### 최신 코드 가져오기

```bash
git pull origin main
```

### 작업 브랜치 생성

```bash
git switch -c 브랜치명
```

### 변경 사항 확인

```bash
git status
```

### 특정 파일 추가

```bash
git add 백엔드/audit_log.py
```

### 커밋

```bash
git commit -m "feat: add security audit logging"
```

### GitHub에 푸시

```bash
git push -u origin sxvln
```

### 이후 변경 사항 업로드

```bash
git add .
git commit -m "update: improve security features"
git push
```

## 7. GitHub 협업 방식

- `main` 브랜치에서 직접 작업하지 않는다.
- 작업 전 최신 코드를 Pull한다.
- 기능별 작업 브랜치를 생성한다.
- 작업이 끝나면 변경 파일을 확인한다.
- 커밋 및 GitHub Push를 진행한다.
- Pull Request(PR)를 생성한다.
- 팀장 검토 후 `main`에 병합한다.

### 작업 흐름

```text
main
  └── 개인 작업 브랜치
       ├── 코드 작성
       ├── 테스트
       ├── Commit
       └── Push
            └── Pull Request
                  └── 코드 검토
                        └── main 병합
```

## 8. 주요 테스트 항목

- [ ] 파일 업로드 정상 작동
- [ ] 보안 링크 생성
- [ ] 잘못된 OTP 접근 차단
- [ ] OTP 실패 횟수 제한
- [ ] 올바른 OTP 인증
- [ ] 1회 열람 후 파일 삭제
- [ ] 시간 만료 후 접근 차단
- [ ] 만료 파일 자동 삭제
- [ ] 보안 이벤트 DB 기록

## 9. 자주 발생하는 오류

- `Could not import module "main"`
  - 백엔드 폴더에서 서버를 실행했는지 확인

- `ModuleNotFoundError`
  - 라이브러리 설치 및 import 경로 확인

- `Connection refused`
  - PostgreSQL 실행 여부 확인

- `404 Not Found`
  - 링크 존재 여부 및 만료 여부 확인

- `401 Unauthorized`
  - OTP 인증 정보 확인

- `429 Too Many Requests`
  - 요청 횟수 제한 초과 여부 확인

- `413 Content Too Large`
  - 파일 크기 제한 확인

## 10. 보안 주의사항

- `.env` 파일을 GitHub에 업로드하지 않는다.
- DB 비밀번호와 암호화 키를 공개하지 않는다.
- OTP 원문을 로그에 저장하지 않는다.
- 파일 업로드 시 확장자와 MIME 타입을 검증한다.
- 만료된 파일이 서버에 남아 있지 않도록 관리한다.
- 작업 전후 Git 상태를 확인한다.

---

**개발 기본 순서**

1. PostgreSQL 실행
2. VS Code 실행
3. 백엔드 폴더 이동
4. FastAPI 서버 실행
5. Swagger API 테스트
6. 프론트엔드 Live Server 실행
7. 기능 테스트
8. GitHub Commit 및 Push
9. Pull Request 생성 및 코드 검토
