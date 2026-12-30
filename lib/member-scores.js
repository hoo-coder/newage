import { supabase } from "./supabase.js";
import { currentMember, currentUser } from "./auth.js";

const VALID_GAMES = new Set(["rps", "tetris", "blackjack"]);

export async function saveMemberScore(game, score, runId = crypto.randomUUID()) {
    if (!VALID_GAMES.has(game) || !Number.isInteger(score) || score < 0 || score > 1000000) {
        throw new Error("유효하지 않은 게임 또는 점수입니다.");
    }
    const member = await currentMember();
    if (!member?.user) {
        throw new Error("회원만 점수를 저장할 수 있습니다. 로그인 후 이용해 주세요.");
    }
    if (!member.profile) {
        throw new Error("마이페이지에서 프로필을 완료한 뒤 점수를 저장하세요.");
    }

    // user_id는 서버(default auth.uid())가 결정하며 클라이언트에서 보내지 않는다.
    const { error } = await supabase
        .from("edu_member_scores")
        .insert({ game, score, run_id: runId });

    if (error) {
        if (error.code === "23505") {
            throw new Error("이미 저장된 게임 기록입니다.");
        }
        throw new Error(error.message);
    }
}

export async function myScores(limit = 20) {
    const user = await currentUser();
    if (!user) return [];

    const { data, error } = await supabase
        .from("edu_member_scores")
        .select("game, score, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(limit);

    if (error) throw new Error(error.message);
    return data ?? [];
}

export async function publicTopScores(game) {
    if (!VALID_GAMES.has(game)) return [];
    const { data, error } = await supabase.rpc("edu_member_ranking", {
        p_game: game
    });
    if (error) throw new Error(error.message);
    return data ?? [];
}
