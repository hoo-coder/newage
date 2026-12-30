import { publicTopScores } from "./lib/member-scores.js";

const game = document.querySelector("#game");
const list = document.querySelector("#list");
const status = document.querySelector("#status");
const refreshBtn = document.querySelector("#refresh");

const SCORE_UNITS = {
    rps: "승",
    tetris: "점",
    blackjack: "승",
};

let request = 0;

function setStatus(state, message) {
    if (!message) {
        status.hidden = true;
        status.textContent = "";
        delete status.dataset.state;
        return;
    }
    status.hidden = false;
    status.dataset.state = state;
    status.textContent = message;
}

async function load() {
    const id = ++request;
    const selectedGame = game.value;
    list.replaceChildren();
    list.hidden = true;
    list.setAttribute("aria-busy", "true");
    refreshBtn.disabled = true;
    setStatus("loading", "랭킹을 불러오는 중...");

    try {
        const rows = await publicTopScores(selectedGame);
        if (id !== request) return;

        if (rows.length === 0) {
            setStatus("empty", "아직 등록된 기록이 없습니다. 첫 번째 기록을 남겨보세요!");
            return;
        }

        const unit = SCORE_UNITS[selectedGame] || "점";
        rows.forEach((row, index) => {
            const rank = index + 1;
            const li = document.createElement("li");
            li.className = rank <= 3 ? `ranking-item is-top-${rank}` : "ranking-item";

            const badge = document.createElement("span");
            badge.className = "rank-badge";
            badge.textContent = String(rank);

            const nickname = document.createElement("span");
            nickname.className = "rank-nickname";
            nickname.textContent = row.display_name ?? row.nickname ?? "회원";

            const score = document.createElement("span");
            score.className = "rank-score";
            score.textContent = `${Number(row.score).toLocaleString("ko-KR")}${unit}`;

            li.append(badge, nickname, score);
            list.append(li);
        });

        list.hidden = false;
        setStatus("", "");
    } catch (e) {
        if (id !== request) return;
        setStatus("error", `조회 실패: ${e?.message || "잠시 후 다시 시도해 주세요."}`);
    } finally {
        if (id === request) {
            list.setAttribute("aria-busy", "false");
            refreshBtn.disabled = false;
        }
    }
}

game.addEventListener("change", load);
refreshBtn.addEventListener("click", load);
load();
