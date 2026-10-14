document.addEventListener('DOMContentLoaded', () => {

    // 1. 첫 화면에서는 메인 화면, 버튼 클릭 시 입력 폼 화면으로 전환
    const goCreateBtn = document.getElementById('goCreateButton');
    const heroSection = document.querySelector('.hero');
    const createSection = document.getElementById('create');
    const aboutSection = document.getElementById('about');

    if (goCreateBtn && heroSection && createSection) {
        goCreateBtn.addEventListener('click', (e) => {
            e.preventDefault();

            // 메인 타이틀 화면 및 정보 숨기기
            heroSection.classList.add('hidden-page');
            if (aboutSection) aboutSection.classList.add('hidden-page');

            // 두 번째 화면(보안 링크 생성 폼) 표시하기
            createSection.classList.remove('hidden-page');

            // 맨 위로 스크롤 이동
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // 2. 모달 열기/닫기 & 클립보드 복사 로직
    const createBtn = document.getElementById('createButton');
    const resultModal = document.getElementById('resultModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const copyUrlBtn = document.getElementById('copyUrlBtn');
    const generatedUrl = document.getElementById('generatedUrl');
    const copySuccessMsg = document.getElementById('copySuccessMsg');

    // 보안 링크 생성 버튼 클릭 시 모달창 나타나기
    if (createBtn && resultModal) {
        createBtn.addEventListener('click', () => {
            resultModal.classList.remove('hidden');
        });
    }

    // 모달창 닫기 버튼
    if (closeModalBtn && resultModal) {
        closeModalBtn.addEventListener('click', () => {
            resultModal.classList.add('hidden');
            if (copySuccessMsg) copySuccessMsg.classList.add('hidden');
        });
    }

    // 클립보드 복사 버튼
    if (copyUrlBtn && generatedUrl && copySuccessMsg) {
        copyUrlBtn.addEventListener('click', () => {
            generatedUrl.select();
            navigator.clipboard.writeText(generatedUrl.value).then(() => {
                copySuccessMsg.classList.remove('hidden');
            });
        });
    }
});