// ==========================================
// OneLink
// ==========================================


const API_BASE_URL =
    "http://127.0.0.1:8000";



// ==========================================
// 페이지 로드
// ==========================================


document.addEventListener(
    "DOMContentLoaded",
    function () {


        console.log(
            "OneLink: JavaScript 로드 완료"
        );


        // ----------------------------------
        // 보안 링크 만들기 버튼
        // ----------------------------------


        const goCreateButton =
            document.getElementById(
                "goCreateButton"
            );


        if (goCreateButton) {


            goCreateButton.addEventListener(
                "click",
                function (event) {


                    event.preventDefault();
                    event.stopPropagation();


                    const createSection =
                        document.getElementById(
                            "create"
                        );


                    if (createSection) {


                        createSection.scrollIntoView({
                            behavior: "smooth"
                        });


                    }


                }
            );


        }



        // ----------------------------------
        // 보안 링크 생성 버튼
        // ----------------------------------


        const createButton =
            document.getElementById(
                "createButton"
            );


        if (createButton) {


            createButton.addEventListener(
                "click",
                function (event) {


                    event.preventDefault();
                    event.stopPropagation();


                    createLink(event);


                }
            );


        }


    }
);



// ==========================================
// 보안 링크 생성
// ==========================================


async function createLink(event) {


    if (event) {


        event.preventDefault();


        event.stopPropagation();


    }



    console.log(
        "OneLink: 보안 링크 생성 시작"
    );



    // ======================================
    // HTML 요소
    // ======================================


    const secretElement =
        document.getElementById(
            "secret"
        );


    const fileInput =
        document.getElementById(
            "file"
        );


    const button =
        document.getElementById(
            "createButton"
        );


    const expireOption =
        document.querySelector(
            'input[name="expire"]:checked'
        );



    // ======================================
    // 입력값
    // ======================================


    const secret =
        secretElement.value.trim();


    const file =
        fileInput.files.length > 0
            ? fileInput.files[0]
            : null;



    // ======================================
    // 입력 확인
    // ======================================


    if (!secret && !file) {


        alert(
            "공유할 정보 또는 파일을 선택해주세요."
        );


        return;


    }



    // ======================================
    // 텍스트 + 파일 동시 입력 방지
    // ======================================


    if (secret && file) {


        alert(
            "텍스트와 파일 중 하나만 선택해주세요."
        );


        return;


    }



    // ======================================
    // 버튼 변경
    // ======================================


    button.disabled = true;


    button.textContent =
        "🔐 보안 링크 생성 중...";



    try {



        // ==================================
        // 파일
        // ==================================


        if (file) {


            console.log(
                "OneLink: 파일 업로드 시작",
                file.name
            );


            const formData =
                new FormData();


            formData.append(
                "file",
                file
            );


            // 현재 60분
            let expireMinutes = 60;


            if (
                expireOption &&
                expireOption.value === "time"
            ) {


                expireMinutes = 60;


            }


            formData.append(
                "expire_minutes",
                expireMinutes
            );


            console.log(
                "OneLink: /api/files 요청"
            );


            const response =
                await fetch(
                    `${API_BASE_URL}/api/files`,
                    {
                        method: "POST",
                        body: formData
                    }
                );


            console.log(
                "OneLink: 서버 응답",
                response.status
            );



            // ----------------------------------
            // 오류
            // ----------------------------------


            if (!response.ok) {


                const errorData =
                    await response
                        .json()
                        .catch(() => null);


                throw new Error(
                    errorData?.detail ||
                    `서버 오류 (${response.status})`
                );


            }



            // ----------------------------------
            // JSON
            // ----------------------------------


            const data =
                await response.json();


            console.log(
                "OneLink: 서버 데이터",
                data
            );



            // ----------------------------------
            // 성공 확인
            // ----------------------------------


            if (!data.success) {


                throw new Error(
                    "파일 링크 생성에 실패했습니다."
                );


            }



            console.log(
                "OneLink: 생성된 링크",
                data.link
            );


            console.log(
                "OneLink: 생성된 OTP",
                data.otp
            );



            // ----------------------------------
            // 화면 표시
            // ----------------------------------


            showCreatedLink(
                data.link,
                data.file_name,
                data.otp
            );


            console.log(
                "OneLink: 파일 링크 생성 완료"
            );


            return;


        }



        // ==================================
        // 텍스트
        // ==================================


        console.log(
            "OneLink: 텍스트 링크 생성 시작"
        );


        let expireMinutes = 60;


        if (
            expireOption &&
            expireOption.value === "time"
        ) {


            expireMinutes = 60;


        }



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



        console.log(
            "OneLink: 서버 응답",
            response.status
        );



        if (!response.ok) {


            const errorData =
                await response
                    .json()
                    .catch(() => null);


            throw new Error(
                errorData?.detail ||
                `서버 오류 (${response.status})`
            );


        }



        const data =
            await response.json();



        console.log(
            "OneLink: 서버 데이터",
            data
        );



        if (!data.success) {


            throw new Error(
                "보안 링크 생성에 실패했습니다."
            );


        }



        console.log(
            "OneLink: 생성된 링크",
            data.link
        );


        console.log(
            "OneLink: 생성된 OTP",
            data.otp
        );



        showCreatedLink(
            data.link,
            "보안 정보",
            data.otp
        );



        console.log(
            "OneLink: 텍스트 링크 생성 완료"
        );



    } catch (error) {


        console.error(
            "OneLink API 오류:",
            error
        );


        alert(
            "보안 링크를 생성하는 중 오류가 발생했습니다.\n\n" +
            error.message
        );


    } finally {


        button.disabled = false;


        button.textContent =
            "🔐 보안 링크 생성";


    }


}



// ==========================================
// 링크 + OTP 화면 표시
// ==========================================


function showCreatedLink(
    link,
    itemName,
    otp
) {


    console.log(
        "OneLink: 링크와 OTP 화면 표시",
        link,
        otp
    );



    // ======================================
    // form-card
    // ======================================


    const formCard =
        document.querySelector(
            ".form-card"
        );


    if (!formCard) {


        console.error(
            "OneLink: .form-card 없음"
        );


        return;


    }



    // ======================================
    // 기존 결과 제거
    // ======================================


    const oldResult =
        document.getElementById(
            "linkResult"
        );


    if (oldResult) {


        oldResult.remove();


    }



    // ======================================
    // 결과 박스
    // ======================================


    const result =
        document.createElement(
            "div"
        );


    result.id =
        "linkResult";


    result.style.marginTop =
        "25px";


    result.style.padding =
        "25px";


    result.style.background =
        "#f7f9fc";


    result.style.border =
        "1px solid #dce1e9";


    result.style.borderRadius =
        "10px";


    result.style.width =
        "100%";


    result.style.boxSizing =
        "border-box";


    result.style.display =
        "block";



    // ======================================
    // 제목
    // ======================================


    const title =
        document.createElement(
            "h3"
        );


    title.textContent =
        "🔐 보안 링크가 생성되었습니다.";


    title.style.margin =
        "0 0 15px 0";



    // ======================================
    // 공유 대상
    // ======================================


    const name =
        document.createElement(
            "p"
        );


    name.textContent =
        `공유 대상: ${itemName}`;


    name.style.margin =
        "0 0 10px 0";


    name.style.color =
        "#666";


    name.style.wordBreak =
        "break-word";



    // ======================================
    // 링크 제목
    // ======================================


    const linkLabel =
        document.createElement(
            "p"
        );


    linkLabel.textContent =
        "🔗 보안 링크";


    linkLabel.style.margin =
        "15px 0 8px 0";


    linkLabel.style.fontWeight =
        "700";


    linkLabel.style.color =
        "#303a4c";



    // ======================================
    // 링크 입력
    // ======================================


    const linkInput =
        document.createElement(
            "input"
        );


    linkInput.type =
        "text";


    linkInput.value =
        link;


    linkInput.readOnly =
        true;


    linkInput.style.width =
        "100%";


    linkInput.style.boxSizing =
        "border-box";


    linkInput.style.padding =
        "12px";


    linkInput.style.border =
        "1px solid #ccc";


    linkInput.style.borderRadius =
        "6px";


    linkInput.style.background =
        "#fff";


    linkInput.style.color =
        "#333";



    // ======================================
    // 링크 복사 버튼
    // ======================================


    const copyLinkButton =
        document.createElement(
            "button"
        );


    copyLinkButton.type =
        "button";


    copyLinkButton.textContent =
        "📋 링크 복사";


    copyLinkButton.className =
        "primary-button";


    copyLinkButton.style.marginTop =
        "12px";


    copyLinkButton.addEventListener(
        "click",
        async function (event) {


            event.preventDefault();


            event.stopPropagation();


            try {


                await navigator.clipboard.writeText(
                    link
                );


                copyLinkButton.textContent =
                    "✅ 링크 복사 완료";


                setTimeout(
                    function () {


                        copyLinkButton.textContent =
                            "📋 링크 복사";


                    },
                    2000
                );


            } catch (error) {


                linkInput.focus();


                linkInput.select();


                document.execCommand(
                    "copy"
                );


                copyLinkButton.textContent =
                    "✅ 링크 복사 완료";


            }


        }
    );



    // ======================================
    // OTP 제목
    // ======================================


    const otpLabel =
        document.createElement(
            "p"
        );


    otpLabel.textContent =
        "🔑 OTP 인증번호";


    otpLabel.style.margin =
        "20px 0 8px 0";


    otpLabel.style.fontWeight =
        "700";


    otpLabel.style.color =
        "#303a4c";



    // ======================================
    // OTP 입력
    // ======================================


    const otpInput =
        document.createElement(
            "input"
        );


    otpInput.type =
        "text";


    otpInput.value =
        otp || "";


    otpInput.readOnly =
        true;


    otpInput.style.width =
        "100%";


    otpInput.style.boxSizing =
        "border-box";


    otpInput.style.padding =
        "14px";


    otpInput.style.border =
        "1px solid #ccc";


    otpInput.style.borderRadius =
        "6px";


    otpInput.style.background =
        "#fff";


    otpInput.style.color =
        "#2563eb";


    otpInput.style.fontSize =
        "22px";


    otpInput.style.fontWeight =
        "800";


    otpInput.style.textAlign =
        "center";


    otpInput.style.letterSpacing =
        "4px";



    // ======================================
    // OTP 복사 버튼
    // ======================================


    const copyOtpButton =
        document.createElement(
            "button"
        );


    copyOtpButton.type =
        "button";


    copyOtpButton.textContent =
        "📋 OTP 복사";


    copyOtpButton.className =
        "primary-button";


    copyOtpButton.style.marginTop =
        "12px";


    copyOtpButton.addEventListener(
        "click",
        async function (event) {


            event.preventDefault();


            event.stopPropagation();


            try {


                await navigator.clipboard.writeText(
                    otp
                );


                copyOtpButton.textContent =
                    "✅ OTP 복사 완료";


                setTimeout(
                    function () {


                        copyOtpButton.textContent =
                            "📋 OTP 복사";


                    },
                    2000
                );


            } catch (error) {


                otpInput.focus();


                otpInput.select();


                document.execCommand(
                    "copy"
                );


                copyOtpButton.textContent =
                    "✅ OTP 복사 완료";


            }


        }
    );



    // ======================================
    // 보안 안내
    // ======================================


    const securityNotice =
        document.createElement(
            "div"
        );


    securityNotice.style.marginTop =
        "20px";


    securityNotice.style.padding =
        "15px";


    securityNotice.style.background =
        "#fff7ed";


    securityNotice.style.border =
        "1px solid #fed7aa";


    securityNotice.style.borderRadius =
        "8px";


    securityNotice.style.color =
        "#9a3412";


    securityNotice.style.fontSize =
        "14px";


    securityNotice.innerHTML =
        `
        <strong>⚠️ 안전한 전달 방법</strong>
        <br>
        링크와 OTP는 서로 다른 경로로 전달하는 것을 권장합니다.
        <br>
        예: 링크는 메신저, OTP는 문자로 전달
        `;



    // ======================================
    // 자동 삭제 안내
    // ======================================


    const notice =
        document.createElement(
            "p"
        );


    notice.textContent =
        "⚠️ 링크는 한 번 열람하면 자동으로 폐기됩니다.";


    notice.style.margin =
        "15px 0 0 0";


    notice.style.color =
        "#555";



    // ======================================
    // 결과 추가
    // ======================================


    result.appendChild(
        title
    );


    result.appendChild(
        name
    );


    result.appendChild(
        linkLabel
    );


    result.appendChild(
        linkInput
    );


    result.appendChild(
        copyLinkButton
    );


    result.appendChild(
        otpLabel
    );


    result.appendChild(
        otpInput
    );


    result.appendChild(
        copyOtpButton
    );


    result.appendChild(
        securityNotice
    );


    result.appendChild(
        notice
    );



    // ======================================
    // 화면에 추가
    // ======================================


    formCard.appendChild(
        result
    );


    console.log(
        "OneLink: 링크와 OTP 화면 표시 완료"
    );


    // 중요:
    // 여기서 scrollIntoView를 사용하지 않음
    // 현재 화면 그대로 유지

}