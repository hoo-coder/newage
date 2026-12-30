import { currentUser, currentProfile, saveProfile, updateProfileName } from "../lib/auth.js";
import { myScores } from "../lib/member-scores.js";

const $ = id => document.getElementById(id);
const GAME_LABELS = { rps: "가위바위보", tetris: "테트리스", blackjack: "블랙잭" };
const SCORE_UNITS = { rps: "승", tetris: "점", blackjack: "승" };

async function loadMyScores() {
    const list = $("my-scores");
    if (!list) return;
    try {
        const rows = await myScores(20);
        list.replaceChildren();
        if (!rows.length) {
            const li = document.createElement("li");
            li.textContent = "저장된 내 게임 기록이 없습니다.";
            list.append(li);
            return;
        }
        for (const row of rows) {
            const li = document.createElement("li");
            const label = GAME_LABELS[row.game] || row.game;
            const unit = SCORE_UNITS[row.game] || "점";
            li.textContent = `${label} · ${Number(row.score).toLocaleString("ko-KR")}${unit}`;
            list.append(li);
        }
    } catch {
        const li = document.createElement("li");
        li.textContent = "내 게임 기록을 불러오지 못했습니다.";
        list.replaceChildren(li);
    }
}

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
    loadMyScores();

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
