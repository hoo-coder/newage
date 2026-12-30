import { currentMember, logout, onAuthChange } from "./auth.js";

const signupLink = document.getElementById("nav-signup");
const loginLink = document.getElementById("nav-login");
const profileLink = document.getElementById("nav-profile");
const logoutBtn = document.getElementById("nav-logout");
const noticeBar = document.getElementById("member-notice");
const noticeText = document.getElementById("member-notice-text");
const noticeClose = document.getElementById("member-notice-close");
const protectedLinks = Array.from(document.querySelectorAll('[data-protected="true"]'));

let isLoggedIn = false;
let refreshSeq = 0;

function hideNotice() {
    if (noticeBar) noticeBar.hidden = true;
}

function showLoginNotice(label) {
    if (!noticeBar || !noticeText) return;
    noticeText.textContent = `${label} 메뉴는 회원 전용입니다. 로그인 후 이용해 주세요.`;
    noticeBar.hidden = false;
}

function applyNavState(member) {
    isLoggedIn = Boolean(member?.user);

    if (signupLink) signupLink.hidden = isLoggedIn;
    if (loginLink) loginLink.hidden = isLoggedIn;
    if (profileLink) {
        profileLink.hidden = !isLoggedIn;
        if (isLoggedIn) {
            const displayName = member.profile?.display_name?.trim();
            profileLink.textContent = displayName
                ? `👤 ${displayName} · 마이페이지`
                : "👤 마이페이지 (프로필 미완료)";
        }
    }
    if (logoutBtn) logoutBtn.hidden = !isLoggedIn;

    if (isLoggedIn) hideNotice();
}

async function refreshMemberNav() {
    const seq = ++refreshSeq;
    const member = await currentMember();
    if (seq !== refreshSeq) return;
    applyNavState(member);
}

protectedLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
        if (isLoggedIn) return;
        event.preventDefault();
        const label = link.dataset.label || link.textContent.trim();
        showLoginNotice(label);
    });
});

if (noticeClose) {
    noticeClose.addEventListener("click", hideNotice);
}

if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        logoutBtn.disabled = true;
        try {
            await logout();
            applyNavState(null);
        } catch (err) {
            if (noticeBar && noticeText) {
                noticeText.textContent = err?.message || "로그아웃에 실패했습니다.";
                noticeBar.hidden = false;
            }
        } finally {
            logoutBtn.disabled = false;
        }
    });
}

onAuthChange(() => {
    refreshMemberNav();
});

window.addEventListener("pageshow", () => {
    refreshMemberNav();
});

refreshMemberNav();
