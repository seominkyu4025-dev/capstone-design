// =========================
// URL에서 토큰 가져오기
// =========================

const params =
    new URLSearchParams(
        window.location.search
    );

const token =
    params.get("token");


// =========================
// 링크 상태 확인
// =========================

const status =
    document.getElementById("linkStatus");

const expireInfo =
    document.getElementById("expireInfo");


if (!token) {

    status.textContent =
        "잘못된 링크";

    expireInfo.textContent =
        "토큰 없음";

} else {

    status.textContent =
        "정상";

    expireInfo.textContent =
        "1회 열람";

    console.log(
        "OneLink Token:",
        token
    );
}


// =========================
// 정보 열람
// =========================

function openSecret() {

    if (!token) {

        alert(
            "유효하지 않은 보안 링크입니다."
        );

        return;
    }


    /*
     * 현재는 프론트엔드 테스트 단계이므로
     * 실제 민감정보를 서버에서 가져오지 않습니다.
     *
     * 나중에는 여기에서:
     *
     * GET /api/links/{token}
     *
     * 등의 API를 호출하게 됩니다.
     */


    const confirmed =
        confirm(
            "이 보안 정보를 열람하시겠습니까?\n\n" +
            "실제 서비스에서는 열람 후 " +
            "링크가 폐기될 수 있습니다."
        );


    if (!confirmed) {
        return;
    }


    showDemoSecret();
}


// =========================
// 테스트용 정보 표시
// =========================

function showDemoSecret() {

    const button =
        document.getElementById(
            "viewButton"
        );


    button.disabled = true;

    button.textContent =
        "✓ 열람 완료";


    const card =
        document.querySelector(
            ".view-card"
        );


    const result =
        document.createElement("div");


    result.className =
        "secret-result";


    result.innerHTML = `

        <div class="secret-icon">
            🔓
        </div>

        <h2>
            테스트 정보
        </h2>

        <p>
            현재는 프론트엔드 테스트 단계입니다.
        </p>

        <div class="demo-secret">
            OneLink 테스트 데이터
        </div>

        <div class="delete-notice">
            🗑️ 실제 서비스에서는 열람 후
            서버에서 데이터를 폐기합니다.
        </div>

    `;


    card.insertBefore(
        result,
        button
    );
}