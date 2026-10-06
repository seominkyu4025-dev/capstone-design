// =========================
// OneLink Frontend
// =========================


// 백엔드 주소
const API_BASE_URL = "http://127.0.0.1:8000";


// =========================
// 메인 화면에서 "보안 링크 만들기" 클릭
// =========================

function goToCreate() {

    const createSection =
        document.getElementById("create");

    createSection.scrollIntoView({
        behavior: "smooth"
    });
}


// =========================
// 파일 선택
// =========================

const fileInput =
    document.getElementById("file");

if (fileInput) {

    fileInput.addEventListener(
        "change",
        function () {

            const fileBox =
                document.querySelector(".file-box");

            const fileText =
                fileBox.querySelector("p");

            if (this.files.length > 0) {

                const selectedFile =
                    this.files[0];

                fileText.textContent =
                    `선택된 파일: ${selectedFile.name}`;

            } else {

                fileText.textContent =
                    "중요한 파일을 선택하세요.";
            }
        }
    );
}


// =========================
// 보안 링크 생성
// =========================

async function createLink() {

    const secret =
        document
            .getElementById("secret")
            .value
            .trim();

    const file =
        document
            .getElementById("file")
            .files[0];

    const expireOption =
        document.querySelector(
            'input[name="expire"]:checked'
        );


    // 아무것도 입력하지 않은 경우
    if (!secret && !file) {

        alert(
            "공유할 정보 또는 파일을 입력해주세요."
        );

        return;
    }


    // 현재는 텍스트 정보만 백엔드 연결
    if (!secret && file) {

        alert(
            "현재 버전에서는 텍스트 정보만 먼저 연결합니다.\n" +
            "파일 업로드 기능은 다음 단계에서 구현합니다."
        );

        return;
    }


    // 선택된 만료 방식
    const expireType =
        expireOption
            ? expireOption.value
            : "once";


    // =========================
    // 만료 시간 설정
    // =========================

    let expireMinutes = 60;


    if (
        expireOption &&
        !isNaN(Number(expireOption.value))
    ) {

        expireMinutes =
            Number(expireOption.value);
    }


    // 1회 열람은 기본 60분
    if (expireType === "once") {

        expireMinutes = 60;
    }


    // =========================
    // FastAPI에 링크 생성 요청
    // =========================

    try {

        const response =
            await fetch(
                `${API_BASE_URL}/api/links`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        content: secret,
                        expire_minutes:
                            expireMinutes
                    })
                }
            );


        // 서버 오류
        if (!response.ok) {

            const errorData =
                await response.json()
                    .catch(() => null);

            throw new Error(
                errorData?.detail ||
                `서버 오류 (${response.status})`
            );
        }


        // 서버 응답
        const data =
            await response.json();


        // FastAPI에서 생성된 실제 토큰
        const token =
            data.token;


        // =========================
        // 실제 view.html 주소 생성
        // =========================

        const link =
            new URL(
                `view.html?token=${encodeURIComponent(token)}`,
                window.location.href
            ).href;


        // 결과 화면 표시
        showLinkResult(
            link,
            token,
            expireType
        );


    } catch (error) {

        console.error(
            "OneLink API 오류:",
            error
        );


        alert(
            "보안 링크 생성에 실패했습니다.\n\n" +
            error.message +
            "\n\n" +
            "백엔드 서버가 실행 중인지 확인해주세요."
        );
    }
}


// =========================
// 링크 생성 결과
// =========================

function showLinkResult(
    link,
    token,
    expireType
) {

    const createSection =
        document.getElementById("create");


    const expireText =
        expireType === "once"
            ? "1회 열람 후 자동 폐기"
            : "설정된 시간 이후 자동 폐기";


    createSection.innerHTML = `

        <div class="section-title">

            <span class="badge">
                LINK CREATED
            </span>

            <h2>
                보안 링크가 생성되었습니다.
            </h2>

            <p>
                아래 링크를 공유하세요.
            </p>

        </div>


        <div class="form-card">

            <label>
                보안 링크
            </label>

            <div
                style="
                    display:flex;
                    gap:10px;
                    margin-top:10px;
                "
            >

                <input
                    id="generatedLink"
                    type="text"
                    value="${link}"
                    readonly
                    style="
                        flex:1;
                        padding:14px;
                        border:1px solid #dce1e9;
                        border-radius:10px;
                        font-size:14px;
                    "
                >

                <button
                    class="primary-button"
                    style="margin-top:0;"
                    onclick="copyLink()"
                >
                    복사
                </button>

            </div>


            <div
                style="
                    margin-top:25px;
                    padding:15px;
                    background:#f7f9fc;
                    border-radius:10px;
                "
            >

                <strong>
                    🔐 열람 조건
                </strong>

                <p
                    style="
                        margin-top:5px;
                        color:#697386;
                        font-size:14px;
                    "
                >
                    ${expireText}
                </p>

            </div>


            <button
                class="primary-button full"
                onclick="resetCreateForm()"
            >
                새로운 보안 링크 만들기
            </button>

        </div>
    `;


    console.log(
        "OneLink Token:",
        token
    );
}


// =========================
// 링크 복사
// =========================

async function copyLink() {

    const linkInput =
        document.getElementById(
            "generatedLink"
        );


    if (!linkInput) {
        return;
    }


    try {

        await navigator.clipboard.writeText(
            linkInput.value
        );

        alert(
            "보안 링크가 클립보드에 복사되었습니다."
        );

    } catch (error) {

        linkInput.select();

        document.execCommand("copy");

        alert(
            "보안 링크가 복사되었습니다."
        );
    }
}


// =========================
// 새로운 링크 만들기
// =========================

function resetCreateForm() {

    location.reload();
}