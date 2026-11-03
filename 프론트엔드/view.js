// ==========================================
// OneLink 수신자 열람 페이지 JavaScript
// ==========================================

const API_BASE_URL = "http://127.0.0.1:8000";

// 열람 API: POST /api/links/{token}/access, body: { "otp": "123456" }
function buildAccessUrl(token) {
    return `${API_BASE_URL}/api/links/${encodeURIComponent(token)}/access`;
}

// 토큰 형식 검사 (영문/숫자/-/_ 8~128자)
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const OTP_PATTERN = /^\d{6}$/;

let currentToken = null;
let blobUrl = null;

document.addEventListener("DOMContentLoaded", () => {
    currentToken = getTokenFromUrl();

    if (!currentToken || !TOKEN_PATTERN.test(currentToken)) {
        showError("잘못된 링크입니다", "링크 주소가 올바르지 않습니다. 전달받은 링크 전체를 다시 확인해주세요.");
        return;
    }

    showState("stateOtp");

    const otpInput = document.getElementById("otpInput");
    otpInput?.focus();

    // 숫자만, 최대 6자리
    otpInput?.addEventListener("input", () => {
        otpInput.value = otpInput.value.replace(/\D/g, "").slice(0, 6);
    });

    otpInput?.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            requestAccess();
        }
    });

    document.getElementById("viewButton")?.addEventListener("click", requestAccess);
    document.getElementById("toggleMaskBtn")?.addEventListener("click", toggleMask);
    document.getElementById("copySecretBtn")?.addEventListener("click", copySecret);
});

// 페이지를 떠날 때 화면에 남은 민감 정보 정리
window.addEventListener("pagehide", clearSensitiveData);

// ==========================================
// 토큰 추출: view.html?token=토큰
// ==========================================

function getTokenFromUrl() {
    const params = new URLSearchParams(location.search);
    return params.get("token");
}

// ==========================================
// 열람 요청
// 페이지를 여는 것만으로는 열람되지 않고, 버튼을 눌러야 요청을 보냄
// (메신저 링크 미리보기가 1회용 링크를 먼저 소모하는 문제 방지)
// ==========================================

async function requestAccess() {
    const otpInput = document.getElementById("otpInput");
    const button = document.getElementById("viewButton");
    const otp = otpInput.value.trim();

    hideOtpError();

    if (!OTP_PATTERN.test(otp)) {
        showOtpError("6자리 OTP를 입력해주세요.");
        otpInput.focus();
        return;
    }

    button.disabled = true;
    button.textContent = "확인 중...";

    try {
        const response = await fetch(buildAccessUrl(currentToken), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ otp })
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            handleErrorResponse(response.status, data);
            return;
        }

        handleSuccess(data);
    } catch (error) {
        console.error("OneLink 열람 오류:", error.message);
        showOtpError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
        button.disabled = false;
        button.textContent = "열람하기";
        otpInput.value = "";
    }
}

// ------------------------------------------
// 성공 응답
// - 텍스트: { success, type: "text", content }
// - 파일:   { success, type: "file", file_data(hex), file_name, content_type }
// ------------------------------------------
function handleSuccess(data) {
    if (!data?.success) {
        showError("내용을 표시할 수 없습니다", "서버 응답이 올바르지 않습니다.");
        return;
    }

    if (data.type === "file") {
        try {
            const bytes = hexToBytes(data.file_data);
            const blob = new Blob([bytes], {
                type: data.content_type || "application/octet-stream"
            });
            blobUrl = URL.createObjectURL(blob);
            showFileResult(data.file_name || "첨부 파일", blobUrl);
        } catch (error) {
            console.error("파일 변환 오류:", error.message);
            showError("파일을 열 수 없습니다", "받은 파일 데이터가 손상되었습니다.");
        }
        return;
    }

    if (data.type === "text" && typeof data.content === "string") {
        showTextResult(data.content);
        return;
    }

    showError("내용을 표시할 수 없습니다", "알 수 없는 서버 응답입니다.");
}

// ------------------------------------------
// 오류 응답
// ------------------------------------------
function handleErrorResponse(status, data) {
    const detail = typeof data?.detail === "string" ? data.detail : "";

    switch (status) {
        case 401:
            showOtpError(detail || "OTP가 올바르지 않습니다.");
            document.getElementById("otpInput")?.focus();
            break;
        case 429:
            showError("링크가 잠겼습니다", detail || "OTP 입력 횟수를 초과했습니다. 보안을 위해 이 링크는 더 이상 열람할 수 없습니다.");
            break;
        case 404:
            showError("존재하지 않는 링크입니다", "링크 주소를 다시 확인해주세요.");
            break;
        case 410:
            showError("사용할 수 없는 링크입니다", "만료되었거나 이미 열람된 링크입니다. 데이터는 폐기되었습니다.");
            break;
        default:
            showOtpError(detail || `서버 오류가 발생했습니다. (${status})`);
    }
}

// HEX 문자열 → 바이트 배열
function hexToBytes(hex) {
    if (typeof hex !== "string" || hex.length % 2 !== 0 || /[^0-9a-fA-F]/.test(hex)) {
        throw new Error("잘못된 파일 데이터");
    }
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
    }
    return bytes;
}

// ==========================================
// 화면 상태 전환
// ==========================================

function showState(stateId) {
    ["stateOtp", "stateContent", "stateError"].forEach((id) => {
        document.getElementById(id)?.classList.toggle("is-hidden", id !== stateId);
    });
}

function showError(title, message) {
    document.getElementById("errorTitle").textContent = title;
    document.getElementById("errorMessage").textContent = message;
    showState("stateError");
}

function showOtpError(message) {
    const el = document.getElementById("otpError");
    el.textContent = message;
    el.classList.remove("is-hidden");
}

function hideOtpError() {
    document.getElementById("otpError")?.classList.add("is-hidden");
}

function showTextResult(content) {
    // textContent/value만 사용 → 받은 내용이 HTML로 실행되지 않음(XSS 방지)
    const textarea = document.getElementById("secretContent");
    textarea.value = content;
    textarea.classList.add("masked");
    document.getElementById("toggleMaskBtn").textContent = "내용 보기";

    document.getElementById("textResult").classList.remove("is-hidden");
    document.getElementById("fileResult").classList.add("is-hidden");
    showState("stateContent");
}

function showFileResult(fileName, url) {
    document.getElementById("fileName").textContent = fileName;
    document.getElementById("downloadBtn").onclick = () => triggerDownload(url, fileName);

    document.getElementById("fileResult").classList.remove("is-hidden");
    document.getElementById("textResult").classList.add("is-hidden");
    showState("stateContent");
}

// ==========================================
// 기능
// ==========================================

function toggleMask() {
    const textarea = document.getElementById("secretContent");
    const masked = textarea.classList.toggle("masked");
    document.getElementById("toggleMaskBtn").textContent = masked ? "내용 보기" : "가리기";
}

async function copySecret() {
    const textarea = document.getElementById("secretContent");
    const message = document.getElementById("viewCopyMsg");
    let copied = false;

    try {
        await navigator.clipboard.writeText(textarea.value);
        copied = true;
    } catch {
        textarea.focus();
        textarea.select();
        copied = document.execCommand("copy");
    }

    message.textContent = copied
        ? "클립보드에 복사되었습니다."
        : "자동 복사에 실패했습니다. 직접 선택해 복사하세요.";
    message.classList.remove("hidden");
}

function triggerDownload(url, fileName) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
}

function clearSensitiveData() {
    const textarea = document.getElementById("secretContent");
    if (textarea) textarea.value = "";

    if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        blobUrl = null;
    }
}