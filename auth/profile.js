import { currentUser, currentProfile, saveProfile, updateProfileName } from "../lib/auth.js";

const $ = id => document.getElementById(id);

async function init() {
    const user = await currentUser();
    if (!user) {
        location.replace("login.html");
        return;
    }

    const p = await currentProfile(user.id);
    const id = user.email?.split("@")[0] ?? "";

    $("id").value = p?.login_id ?? id;
    $("name").value = p?.display_name ?? "";
    $("birth").value = p?.birth_date ?? "";
    $("birth").readOnly = Boolean(p);
    $("profile").hidden = false;
    $("status").textContent = p ? "내 프로필" : "가입 정보를 완료하세요.";

    $("profile").onsubmit = async e => {
        e.preventDefault();
        const button = e.target.querySelector("button");
        button.disabled = true;
        try {
            const name = $("name").value.trim();
            if (!name || name.length > 20)
                throw new Error("이름은 1~20자로 입력하세요.");

            if (!p) {
                await saveProfile(user, id, name, $("birth").value);
                location.reload();
            } else {
                await updateProfileName(user.id, name);
                $("status").textContent = "저장 완료";
            }
        } catch (err) {
            $("status").textContent = err?.message || "저장 실패. 다시 확인하세요.";
        } finally {
            button.disabled = false;
        }
    };
}

init();
