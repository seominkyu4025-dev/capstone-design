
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

// ==========================================
// 보안 링크 생성
// ==========================================

async function createLink(event) {
    event?.preventDefault();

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