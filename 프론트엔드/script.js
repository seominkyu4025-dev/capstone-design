<<<<<<< HEAD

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
=======

const API_BASE_URL = "http://127.0.0.1:8000";

// 링크 만료 시간 (분) - 파일/텍스트 공통
const EXPIRE_MINUTES = 60;

document.addEventListener("DOMContentLoaded", () => {
    // ---------- 화면 전환 ----------
    document.getElementById("goCreateButton")?.addEventListener("click", (event) => {
        event.preventDefault();
        showCreatePage();
    });

    // 헤더의 "보안 링크 생성" 메뉴도 같은 화면 전환 사용
    document.querySelectorAll('a[href="#create"]').forEach((anchor) => {
        anchor.addEventListener("click", (event) => {
            event.preventDefault();
            showCreatePage();
        });
    });

    // 로고 클릭 시 메인 화면으로
    document.querySelector(".logo")?.addEventListener("click", showHeroPage);

    // ---------- 링크 생성 ----------
    document.getElementById("createButton")?.addEventListener("click", createLink);

    // ---------- 결과 모달 ----------
    document.getElementById("copyUrlBtn")?.addEventListener("click", () => {
        copyField("generatedUrl", "copyUrlBtn", "링크가 클립보드에 복사되었습니다.");
    });

    document.getElementById("copyOtpBtn")?.addEventListener("click", () => {
        copyField("generatedOtp", "copyOtpBtn", "OTP가 클립보드에 복사되었습니다.");
    });

    document.getElementById("closeModalBtn")?.addEventListener("click", closeResultModal);
});

// ==========================================
// 화면 전환
// ==========================================

function showCreatePage() {
    const hero = document.querySelector(".hero");
    const createSection = document.getElementById("create");
    if (!createSection) return;

    hero?.classList.add("hidden-page");
    createSection.classList.remove("hidden-page");

    window.scrollTo({ top: 0, behavior: "smooth" });
    document.getElementById("secret")?.focus({ preventScroll: true });
}

function showHeroPage() {
    document.getElementById("create")?.classList.add("hidden-page");
    document.querySelector(".hero")?.classList.remove("hidden-page");
    window.scrollTo({ top: 0, behavior: "smooth" });
}
>>>>>>> 37f6d4385dedfaa433ab2e165a98934554ebfa72

// ==========================================
// 보안 링크 생성
// ==========================================

async function createLink(event) {
<<<<<<< HEAD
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

=======
    event?.preventDefault();

    const secretElement = document.getElementById("secret");
    const fileInput = document.getElementById("file");
    const button = document.getElementById("createButton");

    if (!secretElement || !fileInput || !button) {
        alert("필요한 화면 요소를 찾을 수 없습니다. HTML의 ID를 확인해주세요.");
        return;
    }

>>>>>>> 37f6d4385dedfaa433ab2e165a98934554ebfa72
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

<<<<<<< HEAD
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
=======
    const originalButtonText = button.textContent;
    button.disabled = true;
    button.textContent = "보안 링크 생성 중...";

    try {
        let data;

        if (file) {
            // 파일 링크 생성
            const formData = new FormData();
            formData.append("file", file);
            formData.append("expire_minutes", String(EXPIRE_MINUTES));

            data = await requestJson(`${API_BASE_URL}/api/files`, {
                method: "POST",
                body: formData
            });

            if (!data?.success) {
                throw new Error("파일 링크 생성에 실패했습니다.");
            }

            showResultModal({
                link: data.link,
                itemName: data.file_name || file.name,
                otp: data.otp
            });
        } else {
            // 텍스트 링크 생성
            data = await requestJson(`${API_BASE_URL}/api/links`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    content: secret,
                    expire_minutes: EXPIRE_MINUTES
                })
            });

            if (!data?.success) {
                throw new Error("보안 링크 생성에 실패했습니다.");
            }

            showResultModal({
                link: data.link,
                itemName: "보안 정보",
                otp: data.otp
            });
        }
    } catch (error) {
        // 오류 내용만 기록 (링크/OTP 등 민감 정보는 콘솔에 남기지 않음)
        console.error("OneLink API 오류:", error.message);
        alert("보안 링크 생성 중 오류가 발생했습니다.\n\n" + error.message);
    } finally {
        button.disabled = false;
        button.textContent = originalButtonText || "보안 링크 생성";
    }
}

async function requestJson(url, options) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(data?.detail || `서버 오류 (${response.status})`);
    }

    return data;
}

// ==========================================
// 결과 모달
// ==========================================

function showResultModal({ link, itemName, otp }) {
    const modal = document.getElementById("resultModal");
    if (!modal) {
        alert("링크가 생성되었습니다.\n" + link);
        return;
    }

    document.getElementById("resultItemName").textContent = itemName || "보안 정보";
    document.getElementById("generatedUrl").value = link;

    const otpBox = document.getElementById("otpBox");
    const otpInput = document.getElementById("generatedOtp");
    if (otp) {
        otpInput.value = otp;
        otpBox.classList.remove("is-hidden");
    } else {
        otpInput.value = "";
        otpBox.classList.add("is-hidden");
    }

    document.getElementById("expireNotice").textContent =
        `한 번 열람하면 즉시 폐기되며, 열람하지 않아도 ${EXPIRE_MINUTES}분 후 자동 폐기됩니다.`;

    resetCopyState();
    modal.classList.remove("hidden");
    document.getElementById("copyUrlBtn")?.focus();
}

function closeResultModal() {
    document.getElementById("resultModal")?.classList.add("hidden");

    // 민감 정보가 화면(DOM)에 남지 않도록 모달과 입력 폼을 비움
    document.getElementById("generatedUrl").value = "";
    document.getElementById("generatedOtp").value = "";
    document.getElementById("secret").value = "";
    document.getElementById("file").value = "";
    resetCopyState();
}

// ==========================================
// 클립보드 복사
// ==========================================

async function copyField(inputId, buttonId, successText) {
    const input = document.getElementById(inputId);
    const button = document.getElementById(buttonId);
    if (!input || !input.value) return;

    let copied = false;
    try {
        await navigator.clipboard.writeText(input.value);
        copied = true;
    } catch {
        // clipboard API를 못 쓰는 환경용 대체 방법
        input.focus();
        input.select();
        copied = document.execCommand("copy");
    }

    resetCopyState();
    const message = document.getElementById("copySuccessMsg");

    if (copied) {
        button.textContent = "완료";
        message.textContent = successText;
    } else {
        message.textContent = "자동 복사에 실패했습니다. 직접 선택해 복사하세요.";
    }
    message.classList.remove("hidden");
}

function resetCopyState() {
    const urlBtn = document.getElementById("copyUrlBtn");
    const otpBtn = document.getElementById("copyOtpBtn");
    if (urlBtn) urlBtn.textContent = "복사";
    if (otpBtn) otpBtn.textContent = "복사";
    document.getElementById("copySuccessMsg")?.classList.add("hidden");
}
>>>>>>> 37f6d4385dedfaa433ab2e165a98934554ebfa72
