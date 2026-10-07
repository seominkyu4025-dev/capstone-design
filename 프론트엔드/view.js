document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // URL에서 token 가져오기
    // ==========================================

    const params = new URLSearchParams(
        window.location.search
    );

    const token = params.get("token");


    // ==========================================
    // HTML 요소
    // ==========================================

    const expireInfo =
        document.getElementById("expireInfo");

    const linkStatus =
        document.getElementById("linkStatus");

    const viewButton =
        document.getElementById("viewButton");

    const otpInput =
        document.getElementById("otpInput");

    const otpMessage =
        document.getElementById("otpMessage");

    const otpSection =
        document.getElementById("otpSection");


    // ==========================================
    // 토큰 확인
    // ==========================================

    if (!token) {

        if (linkStatus) {
            linkStatus.textContent =
                "잘못된 링크입니다.";
        }

        if (viewButton) {
            viewButton.disabled = true;
        }

        if (otpInput) {
            otpInput.disabled = true;
        }

        return;
    }


    // ==========================================
    // 기본 상태 표시
    // ==========================================

    if (linkStatus) {
        linkStatus.textContent =
            "OTP 인증 필요";
    }

    if (expireInfo) {
        expireInfo.textContent =
            "OTP 인증 후 1회 열람할 수 있습니다.";
    }


    // ==========================================
    // OTP 입력값 숫자만 허용
    // ==========================================

    if (otpInput) {

        otpInput.addEventListener(
            "input",
            () => {

                otpInput.value =
                    otpInput.value
                        .replace(/\D/g, "")
                        .slice(0, 6);
            }
        );


        // Enter 키로 인증
        otpInput.addEventListener(
            "keydown",
            (event) => {

                if (event.key === "Enter") {

                    event.preventDefault();

                    openSecret();
                }
            }
        );
    }


    // ==========================================
    // 열람 버튼
    // ==========================================

    if (viewButton) {

        viewButton.addEventListener(
            "click",
            openSecret
        );
    }


    // ==========================================
    // 파일 다운로드
    // ==========================================

    function downloadFile(
        hexData,
        fileName,
        contentType
    ) {

        try {

            // HEX → Uint8Array
            const bytes = new Uint8Array(
                hexData.length / 2
            );


            for (
                let i = 0;
                i < hexData.length;
                i += 2
            ) {

                bytes[i / 2] =
                    parseInt(
                        hexData.substring(i, i + 2),
                        16
                    );
            }


            // Blob 생성
            const blob = new Blob(
                [bytes],
                {
                    type:
                        contentType ||
                        "application/octet-stream"
                }
            );


            // 다운로드 URL
            const url =
                URL.createObjectURL(blob);


            // 다운로드 링크 생성
            const a =
                document.createElement("a");

            a.href = url;
            a.download = fileName;

            document.body.appendChild(a);

            a.click();

            a.remove();


            // URL 정리
            setTimeout(() => {

                URL.revokeObjectURL(url);

            }, 1000);


        } catch (error) {

            console.error(
                "파일 다운로드 오류:",
                error
            );

            throw error;
        }
    }


    // ==========================================
    // OTP 인증 및 정보 열람
    // ==========================================

    async function openSecret() {

        // ======================================
        // OTP 입력 확인
        // ======================================

        if (!otpInput) {
            return;
        }


        const otp =
            otpInput.value.trim();


        if (!/^\d{6}$/.test(otp)) {

            if (otpMessage) {

                otpMessage.textContent =
                    "⚠️ 6자리 OTP를 입력해주세요.";
            }

            otpInput.focus();

            return;
        }


        // ======================================
        // 로딩 상태
        // ======================================

        if (viewButton) {

            viewButton.disabled = true;

            viewButton.textContent =
                "🔐 인증 중...";
        }


        if (otpMessage) {

            otpMessage.textContent =
                "OTP를 확인하고 있습니다...";
        }


        try {

            // ==================================
            // 서버에 OTP 전송
            // ==================================

            const response =
                await fetch(
                    `http://127.0.0.1:8000/api/links/${encodeURIComponent(token)}/access`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json"
                        },

                        body: JSON.stringify({
                            otp: otp
                        })
                    }
                );


            // ==================================
            // 응답 데이터
            // ==================================

            let data = null;

            try {

                data =
                    await response.json();

            } catch (error) {

                data = null;
            }


            // ==================================
            // OTP 틀림
            // ======================================

            if (response.status === 401) {

                if (otpMessage) {

                    otpMessage.textContent =
                        "❌ " +
                        (
                            data?.detail ||
                            "OTP가 올바르지 않습니다."
                        );
                }


                // 다시 입력할 수 있도록 활성화
                if (viewButton) {

                    viewButton.disabled = false;

                    viewButton.textContent =
                        "🔓 OTP 인증하고 정보 열람하기";
                }


                otpInput.focus();

                otpInput.select();

                return;
            }


            // ==================================
            // OTP 5회 실패 → 잠금
            // ======================================

            if (response.status === 429) {

                if (otpMessage) {

                    otpMessage.textContent =
                        "🔒 " +
                        (
                            data?.detail ||
                            "OTP 입력 횟수를 초과했습니다. 링크가 잠겼습니다."
                        );
                }


                // OTP 입력창 비활성화
                otpInput.disabled = true;


                // 버튼 비활성화
                if (viewButton) {

                    viewButton.disabled = true;

                    viewButton.textContent =
                        "🔒 링크가 잠겼습니다.";
                }


                return;
            }


            // ==================================
            // 존재하지 않는 링크
            // ======================================

            if (response.status === 404) {

                if (otpMessage) {

                    otpMessage.textContent =
                        "❌ 존재하지 않는 링크입니다.";
                }


                otpInput.disabled = true;


                if (viewButton) {

                    viewButton.disabled = true;

                    viewButton.textContent =
                        "사용할 수 없는 링크";
                }


                return;
            }


            // ==================================
            // 만료된 링크
            // ======================================

            if (response.status === 410) {

                if (otpMessage) {

                    otpMessage.textContent =
                        "⏰ 만료되었거나 이미 사용된 링크입니다.";
                }


                otpInput.disabled = true;


                if (viewButton) {

                    viewButton.disabled = true;

                    viewButton.textContent =
                        "만료된 링크";
                }


                return;
            }


            // ==================================
            // 기타 서버 오류
            // ======================================

            if (!response.ok) {

                throw new Error(
                    data?.detail ||
                    "서버 오류가 발생했습니다."
                );
            }


            // ==================================
            // 인증 성공
            // ======================================

            if (
                data &&
                data.success
            ) {

                // OTP 영역 숨기기
                if (otpSection) {
                    otpSection.style.display =
                        "none";
                }


                // 버튼 숨기기
                if (viewButton) {
                    viewButton.style.display =
                        "none";
                }


                // 상태 변경
                if (linkStatus) {

                    linkStatus.textContent =
                        "OTP 인증 성공";
                }


                if (expireInfo) {

                    expireInfo.textContent =
                        "정보가 1회 열람되었습니다.";
                }


                // ==================================
                // 파일
                // ==================================

                if (data.type === "file") {

                    if (otpMessage) {

                        otpMessage.textContent =
                            "✅ OTP 인증 성공! 파일을 다운로드합니다.";
                    }


                    // 파일 다운로드
                    downloadFile(
                        data.file_data,
                        data.file_name,
                        data.content_type
                    );


                    return;
                }


                // ==================================
                // 텍스트
                // ==================================

                if (data.type === "text") {

                    if (otpMessage) {

                        otpMessage.textContent =
                            "✅ OTP 인증 성공!";
                    }


                    // 결과 영역 생성
                    const result =
                        document.createElement("div");

                    result.className =
                        "secret-result";


                    // 아이콘
                    const icon =
                        document.createElement("div");

                    icon.className =
                        "secret-icon";

                    icon.textContent =
                        "🔓";


                    // 제목
                    const title =
                        document.createElement("h2");

                    title.textContent =
                        "보안 정보";


                    // 내용
                    const content =
                        document.createElement("div");

                    content.className =
                        "demo-secret";

                    content.textContent =
                        data.content;


                    // 삭제 안내
                    const notice =
                        document.createElement("div");

                    notice.className =
                        "delete-notice";

                    notice.textContent =
                        "이 정보는 1회 열람 후 서버에서 삭제되었습니다.";


                    // DOM 구성
                    result.appendChild(icon);

                    result.appendChild(title);

                    result.appendChild(content);

                    result.appendChild(notice);


                    // 기존 결과 제거
                    const oldResult =
                        document.querySelector(
                            ".secret-result"
                        );

                    if (oldResult) {
                        oldResult.remove();
                    }


                    // 페이지에 추가
                    const viewCard =
                        document.querySelector(
                            ".view-card"
                        );

                    if (viewCard) {

                        viewCard.appendChild(
                            result
                        );

                    } else {

                        document.body.appendChild(
                            result
                        );
                    }


                    return;
                }
            }


            // ==================================
            // 알 수 없는 응답
            // ==================================

            throw new Error(
                "알 수 없는 서버 응답입니다."
            );


        } catch (error) {

            console.error(
                "OTP 인증 오류:",
                error
            );


            if (otpMessage) {

                otpMessage.textContent =
                    "❌ " +
                    (
                        error.message ||
                        "오류가 발생했습니다."
                    );
            }


            // 네트워크 오류 등의 경우
            // 다시 시도할 수 있도록 활성화

            if (viewButton) {

                viewButton.disabled = false;

                viewButton.textContent =
                    "🔓 OTP 인증하고 정보 열람하기";
            }
        }
    }

});