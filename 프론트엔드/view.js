const API_BASE_URL = "http://127.0.0.1:8000";

const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get("token");

const expireInfo = document.getElementById("expireInfo");
const linkStatus = document.getElementById("linkStatus");
const viewButton = document.getElementById("viewButton");


if (!token) {
    expireInfo.textContent = "확인할 수 없음";
    linkStatus.textContent = "잘못된 링크";
    viewButton.disabled = true;
} else {
    expireInfo.textContent = "1회 열람";
    linkStatus.textContent = "열람 가능";
}


// ==========================================
// 파일 다운로드 함수
// ==========================================

function downloadFile(fileData, fileName, contentType) {

    // HEX 문자열 → 바이트 배열
    const byteCharacters = fileData.match(/.{1,2}/g) || [];

    const byteArray = new Uint8Array(
        byteCharacters.map(byte => parseInt(byte, 16))
    );

    // Blob 생성
    const blob = new Blob(
        [byteArray],
        {
            type: contentType || "application/octet-stream"
        }
    );

    // 다운로드 URL 생성
    const downloadUrl = URL.createObjectURL(blob);

    // 다운로드 링크 생성
    const downloadLink = document.createElement("a");

    downloadLink.href = downloadUrl;
    downloadLink.download = fileName || "download";
    downloadLink.style.display = "none";

    document.body.appendChild(downloadLink);

    downloadLink.click();

    document.body.removeChild(downloadLink);

    // 임시 URL 삭제
    URL.revokeObjectURL(downloadUrl);
}


// ==========================================
// 보안 링크 열람
// ==========================================

async function openSecret() {

    if (!token) {
        alert("잘못된 보안 링크입니다.");
        return;
    }

    viewButton.disabled = true;
    viewButton.textContent = "🔓 정보 확인 중...";


    try {

        const response = await fetch(
            `${API_BASE_URL}/api/links/${encodeURIComponent(token)}`,
            {
                method: "GET"
            }
        );


        // ======================================
        // 이미 사용된 링크
        // ======================================

        if (response.status === 410) {

            const errorData =
                await response.json().catch(() => null);

            linkStatus.textContent = "사용 완료";

            viewButton.textContent = "이미 사용된 링크";

            alert(
                errorData?.detail ||
                "이미 사용된 링크입니다."
            );

            return;
        }


        // ======================================
        // 존재하지 않는 링크
        // ======================================

        if (response.status === 404) {

            linkStatus.textContent = "존재하지 않음";

            viewButton.textContent = "유효하지 않은 링크";

            alert(
                "존재하지 않는 보안 링크입니다."
            );

            return;
        }


        // ======================================
        // 기타 서버 오류
        // ======================================

        if (!response.ok) {

            throw new Error(
                `서버 오류 (${response.status})`
            );
        }


        // JSON 데이터 가져오기
        const data = await response.json();


        if (!data.success) {
            throw new Error(
                "정보를 가져오지 못했습니다."
            );
        }


        // ======================================
        // 파일 링크
        // ======================================

        if (data.type === "file") {

            linkStatus.textContent = "다운로드 완료";

            viewButton.style.display = "none";


            // 파일 정보 박스
            const fileBox = document.createElement("div");

            fileBox.style.width = "100%";
            fileBox.style.boxSizing = "border-box";
            fileBox.style.margin = "25px 0 0 0";
            fileBox.style.padding = "30px 20px";

            fileBox.style.display = "flex";
            fileBox.style.flexDirection = "column";
            fileBox.style.alignItems = "center";
            fileBox.style.justifyContent = "center";

            fileBox.style.background = "#f7f9fc";
            fileBox.style.border = "1px solid #dce1e9";
            fileBox.style.borderRadius = "10px";

            fileBox.style.textAlign = "center";
            fileBox.style.overflow = "hidden";


            // 파일 아이콘
            const fileIcon = document.createElement("div");

            fileIcon.textContent = "📄";

            fileIcon.style.fontSize = "48px";


            // 파일명
            const fileName = document.createElement("strong");

            fileName.textContent = data.file_name;

            fileName.style.display = "block";
            fileName.style.width = "100%";
            fileName.style.marginTop = "10px";

            fileName.style.fontSize = "18px";
            fileName.style.fontWeight = "700";

            fileName.style.wordBreak = "break-word";
            fileName.style.overflowWrap = "anywhere";


            // 파일 크기
            const fileSize = document.createElement("p");

            const sizeKB =
                Math.round(data.file_size / 1024);

            fileSize.textContent =
                `파일 크기: ${sizeKB} KB`;

            fileSize.style.margin = "10px 0 0 0";
            fileSize.style.color = "#666";


            // 다운로드 완료 메시지
            const downloadMessage =
                document.createElement("p");

            downloadMessage.textContent =
                "🔐 1회 열람된 파일입니다.";

            downloadMessage.style.margin =
                "15px 0 0 0";

            downloadMessage.style.color = "#333";


            fileBox.appendChild(fileIcon);
            fileBox.appendChild(fileName);
            fileBox.appendChild(fileSize);
            fileBox.appendChild(downloadMessage);


            document
                .querySelector(".view-card")
                .appendChild(fileBox);


            // 실제 파일 다운로드
            downloadFile(
                data.file_data,
                data.file_name,
                data.content_type
            );


            console.log(
                "OneLink: 파일 다운로드 완료"
            );

            return;
        }


        // ======================================
        // 텍스트 링크
        // ======================================

        linkStatus.textContent = "열람 완료";

        viewButton.style.display = "none";


        const secretBox =
            document.createElement("div");

        secretBox.style.width = "100%";
        secretBox.style.boxSizing = "border-box";

        secretBox.style.margin =
            "25px 0 0 0";

        secretBox.style.padding =
            "30px 20px";

        secretBox.style.display = "flex";
        secretBox.style.flexDirection = "column";
        secretBox.style.alignItems = "center";
        secretBox.style.justifyContent = "center";

        secretBox.style.background = "#f7f9fc";

        secretBox.style.border =
            "1px solid #dce1e9";

        secretBox.style.borderRadius = "10px";

        secretBox.style.textAlign = "center";
        secretBox.style.overflow = "hidden";


        const secretTitle =
            document.createElement("strong");

        secretTitle.textContent =
            "🔐 보호된 정보";

        secretTitle.style.display = "block";
        secretTitle.style.width = "100%";

        secretTitle.style.textAlign = "center";

        secretTitle.style.fontSize = "20px";
        secretTitle.style.fontWeight = "700";


        const secretContent =
            document.createElement("p");

        secretContent.textContent =
            data.content;

        secretContent.style.display = "block";
        secretContent.style.width = "100%";

        secretContent.style.margin =
            "20px 0 0 0";

        secretContent.style.padding = "0";

        secretContent.style.color = "#333";

        secretContent.style.fontSize = "18px";
        secretContent.style.lineHeight = "1.6";

        secretContent.style.textAlign = "center";

        secretContent.style.wordBreak =
            "break-word";

        secretContent.style.overflowWrap =
            "anywhere";


        secretBox.appendChild(secretTitle);
        secretBox.appendChild(secretContent);


        document
            .querySelector(".view-card")
            .appendChild(secretBox);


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

        viewButton.disabled = false;

        viewButton.textContent =
            "🔓 정보 열람하기";


        alert(
            "정보를 가져오는 중 오류가 발생했습니다.\n\n" +
            error.message
        );
    }
}