// =========================
// OneLink View Page
// =========================


// =========================
// 백엔드 주소
// =========================

const API_BASE_URL =
    "http://127.0.0.1:8000";


// =========================
// URL에서 토큰 가져오기
// =========================

const urlParams =
    new URLSearchParams(
        window.location.search
    );

const token =
    urlParams.get("token");


// =========================
// HTML 요소
// =========================

const expireInfo =
    document.getElementById("expireInfo");

const linkStatus =
    document.getElementById("linkStatus");

const viewButton =
    document.getElementById("viewButton");


// =========================
// 페이지 로드
// =========================

if (!token) {

    expireInfo.textContent =
        "확인할 수 없음";

    linkStatus.textContent =
        "잘못된 링크";

    viewButton.disabled = true;

} else {

    expireInfo.textContent =
        "1회 열람";

    linkStatus.textContent =
        "열람 가능";
}


// =========================
// 정보 열람
// =========================

async function openSecret() {

    if (!token) {

        alert(
            "잘못된 보안 링크입니다."
        );

        return;
    }


    viewButton.disabled = true;

    viewButton.textContent =
        "🔓 정보 확인 중...";


    try {

        // =========================
        // FastAPI 요청
        // =========================

        const response =
            await fetch(
                `${API_BASE_URL}/api/links/${encodeURIComponent(token)}`,
                {
                    method: "GET"
                }
            );


        // =========================
        // 이미 사용된 링크
        // =========================

        if (response.status === 410) {

            const errorData =
                await response.json()
                    .catch(() => null);

            linkStatus.textContent =
                "사용 완료";

            viewButton.textContent =
                "이미 사용된 링크";

            alert(
                errorData?.detail ||
                "이미 사용된 링크입니다."
            );

            return;
        }


        // =========================
        // 존재하지 않는 링크
        // =========================

        if (response.status === 404) {

            linkStatus.textContent =
                "존재하지 않음";

            viewButton.textContent =
                "유효하지 않은 링크";

            alert(
                "존재하지 않는 보안 링크입니다."
            );

            return;
        }


        // =========================
        // 기타 오류
        // =========================

        if (!response.ok) {

            throw new Error(
                `서버 오류 (${response.status})`
            );
        }


        // =========================
        // 정상 응답
        // =========================

        const data =
            await response.json();


        if (!data.success) {

            throw new Error(
                "정보를 가져오지 못했습니다."
            );
        }


        // =========================
        // 열람 완료
        // =========================

        linkStatus.textContent =
            "열람 완료";

        viewButton.style.display =
            "none";


        // =========================
        // 보호된 정보 박스
        // =========================

        const secretBox =
            document.createElement("div");


        // 박스 기본 설정
        secretBox.style.width =
            "100%";

        secretBox.style.boxSizing =
            "border-box";

        secretBox.style.margin =
            "25px 0 0 0";

        secretBox.style.padding =
            "30px 20px";


        // =========================
        // Flex 강제 중앙 정렬
        // =========================

        secretBox.style.display =
            "flex";

        secretBox.style.flexDirection =
            "column";

        secretBox.style.alignItems =
            "center";

        secretBox.style.justifyContent =
            "center";


        // =========================
        // 박스 디자인
        // =========================

        secretBox.style.background =
            "#f7f9fc";

        secretBox.style.border =
            "1px solid #dce1e9";

        secretBox.style.borderRadius =
            "10px";

        secretBox.style.textAlign =
            "center";

        secretBox.style.overflow =
            "hidden";


        // =========================
        // 제목
        // =========================

        const secretTitle =
            document.createElement("strong");

        secretTitle.textContent =
            "🔐 보호된 정보";


        secretTitle.style.display =
            "block";

        secretTitle.style.width =
            "100%";

        secretTitle.style.textAlign =
            "center";

        secretTitle.style.fontSize =
            "20px";

        secretTitle.style.fontWeight =
            "700";


        // =========================
        // 실제 비밀정보
        // =========================

        const secretContent =
            document.createElement("p");

        secretContent.textContent =
            data.content;


        secretContent.style.display =
            "block";

        secretContent.style.width =
            "100%";

        secretContent.style.margin =
            "20px 0 0 0";

        secretContent.style.padding =
            "0";

        secretContent.style.color =
            "#333";

        secretContent.style.fontSize =
            "18px";

        secretContent.style.lineHeight =
            "1.6";

        secretContent.style.textAlign =
            "center";

        secretContent.style.wordBreak =
            "break-word";

        secretContent.style.overflowWrap =
            "anywhere";


        // =========================
        // 박스에 추가
        // =========================

        secretBox.appendChild(
            secretTitle
        );

        secretBox.appendChild(
            secretContent
        );


        // =========================
        // 화면에 추가
        // =========================

        const viewCard =
            document.querySelector(
                ".view-card"
            );

        viewCard.appendChild(
            secretBox
        );


        console.log(
            "OneLink: 정보 열람 완료"
        );


    } catch (error) {

        console.error(
            "OneLink API 오류:",
            error
        );


        linkStatus.textContent =
            "오류 발생";

        viewButton.disabled =
            false;

        viewButton.textContent =
            "🔓 정보 열람하기";


        alert(
            "정보를 가져오는 중 오류가 발생했습니다.\n\n" +
            error.message
        );
    }
}