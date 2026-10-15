
// ==========================================
// OneLink 프론트엔드 JavaScript
// ==========================================

const API_BASE_URL = "http://127.0.0.1:8000";

// 테스트용 만료 시간
const FILE_EXPIRE_MINUTES = 1;
const TEXT_EXPIRE_MINUTES = 60;

document.addEventListener("DOMContentLoaded", () => {
    console.log("OneLink: JavaScript 로드 완료");

    const goCreateButton = document.getElementById("goCreateButton");

    if (goCreateButton) {
        goCreateButton.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();

            const createSection = document.getElementById("create");
            if (createSection) {
                createSection.scrollIntoView({ behavior: "smooth" });
            }
        });
    }

    const createButton = document.getElementById("createButton");

    if (createButton) {
        createButton.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            createLink(event);
        });
    }
});

// ==========================================
// 보안 링크 생성
// ==========================================

async function createLink(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }

    const secretElement = document.getElementById("secret");
    const fileInput = document.getElementById("file");
    const button = document.getElementById("createButton");

    if (!secretElement || !fileInput || !button) {
        alert("필요한 화면 요소를 찾을 수 없습니다. HTML의 ID를 확인해주세요.");
        return;
    }

    const secret = secretElement.value.trim();
    const file = fileInput.files?.length ? fileInput.files[0] : null;

    if (!secret && !file) {
        alert("공유할 정보 또는 파일을 선택해주세요.");
        return;
    }

    if (secret && file) {
        alert("텍스트와 파일 중 하나만 선택해주세요.");
        return;
    }

    button.disabled = true;
    const originalButtonText = button.textContent;
    button.textContent = "🔐 보안 링크 생성 중...";

    try {
        // 파일 링크 생성
        if (file) {
            const formData = new FormData();

            formData.append("file", file);

            // 파일 만료 시간 1분을 백엔드에 명시적으로 전달
            formData.append(
                "expire_minutes",
                String(FILE_EXPIRE_MINUTES)
            );

            console.log(
                `파일 업로드: ${file.name}, 만료 시간: ${FILE_EXPIRE_MINUTES}분`
            );

            const response = await fetch(`${API_BASE_URL}/api/files`, {
                method: "POST",
                body: formData
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(
                    data?.detail || `서버 오류 (${response.status})`
                );
            }

            if (!data?.success) {
                throw new Error("파일 링크 생성에 실패했습니다.");
            }

            showCreatedLink(data.link, data.file_name, data.otp, "file");
            return;
        }

        // 텍스트 링크 생성
        const response = await fetch(`${API_BASE_URL}/api/links`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                content: secret,
                expire_minutes: TEXT_EXPIRE_MINUTES
            })
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            throw new Error(
                data?.detail || `서버 오류 (${response.status})`
            );
        }

        if (!data?.success) {
            throw new Error("보안 링크 생성에 실패했습니다.");
        }

        showCreatedLink(data.link, "보안 정보", data.otp, "text");

    } catch (error) {
        console.error("OneLink API 오류:", error);

        alert(
            "보안 링크 생성 중 오류가 발생했습니다.\n\n" +
            error.message
        );

    } finally {
        button.disabled = false;
        button.textContent = originalButtonText || "🔐 보안 링크 생성";
    }
}

// ==========================================
// 생성된 링크와 OTP 표시
// ==========================================

function showCreatedLink(link, itemName, otp, type) {
    const formCard = document.querySelector(".form-card");

    if (!formCard) {
        alert(
            "링크는 생성되었지만 결과 표시 영역을 찾을 수 없습니다.\n" +
            link
        );
        return;
    }

    document.getElementById("linkResult")?.remove();

    const result = document.createElement("div");
    result.id = "linkResult";

    Object.assign(result.style, {
        marginTop: "25px",
        padding: "25px",
        background: "#f7f9fc",
        border: "1px solid #dce1e9",
        borderRadius: "10px",
        width: "100%",
        boxSizing: "border-box"
    });

    const title = document.createElement("h3");
    title.textContent = "🔐 보안 링크가 생성되었습니다.";
    result.appendChild(title);

    const name = document.createElement("p");
    name.textContent = `공유 대상: ${itemName || "파일"}`;
    name.style.wordBreak = "break-word";
    result.appendChild(name);

    // 링크 표시
    const linkInput = document.createElement("input");
    linkInput.type = "text";
    linkInput.value = link;
    linkInput.readOnly = true;

    Object.assign(linkInput.style, {
        width: "100%",
        boxSizing: "border-box",
        padding: "12px",
        border: "1px solid #ccc",
        borderRadius: "6px"
    });

    result.appendChild(linkInput);

    // 링크 복사
    const copyLinkButton = document.createElement("button");
    copyLinkButton.type = "button";
    copyLinkButton.textContent = "📋 링크 복사";
    copyLinkButton.className = "primary-button";
    copyLinkButton.style.marginTop = "12px";

    copyLinkButton.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(link);
            copyLinkButton.textContent = "✅ 복사 완료";
        } catch {
            linkInput.focus();
            linkInput.select();

            const copied = document.execCommand("copy");
            copyLinkButton.textContent = copied
                ? "✅ 복사 완료"
                : "링크를 선택해 복사하세요";
        }
    });

    result.appendChild(copyLinkButton);

    // OTP 표시 및 복사
    if (otp) {
        const otpLabel = document.createElement("p");
        otpLabel.textContent = "🔑 열람 OTP (링크와 별도로 전달하세요)";
        otpLabel.style.marginTop = "18px";
        result.appendChild(otpLabel);

        const otpInput = document.createElement("input");
        otpInput.type = "text";
        otpInput.value = otp;
        otpInput.readOnly = true;
        otpInput.inputMode = "numeric";

        Object.assign(otpInput.style, {
            width: "100%",
            boxSizing: "border-box",
            padding: "12px",
            border: "1px solid #ccc",
            borderRadius: "6px",
            letterSpacing: "3px"
        });

        result.appendChild(otpInput);

        const copyOtpButton = document.createElement("button");
        copyOtpButton.type = "button";
        copyOtpButton.textContent = "📋 OTP 복사";
        copyOtpButton.className = "primary-button";
        copyOtpButton.style.marginTop = "8px";

        copyOtpButton.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(otp);
                copyOtpButton.textContent = "✅ OTP 복사 완료";
            } catch {
                otpInput.focus();
                otpInput.select();

                const copied = document.execCommand("copy");
                copyOtpButton.textContent = copied
                    ? "✅ OTP 복사 완료"
                    : "OTP를 선택해 복사하세요";
            }
        });

        result.appendChild(copyOtpButton);
    }

    const notice = document.createElement("p");
    notice.textContent = type === "file"
        ? `⚠️ 파일 링크 유효기간: ${FILE_EXPIRE_MINUTES}분(테스트용). 만료되거나 열람하면 서버의 파일이 삭제됩니다.`
        : `⚠️ 텍스트 링크 유효기간: ${TEXT_EXPIRE_MINUTES}분.`;

    notice.style.marginTop = "15px";
    result.appendChild(notice);

    formCard.appendChild(result);
}
