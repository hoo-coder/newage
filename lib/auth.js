import { supabase } from "./supabase.js";

export function normalizeId(id) {
    const v = id.trim().toLowerCase();
    if (!/^[a-z0-9_]{4,20}$/.test(v))
        throw new Error("ID는 영문 소문자·숫자·밑줄 4~20자여야 합니다.");
    return v;
}

export const accountEmail = id =>
    normalizeId(id) + "@member.example.com";

export async function checkUsernameAvailable(id) {
    const username = normalizeId(id);
    const { data, error } = await supabase.rpc("check_username_available", {
        p_username: username
    });
    if (error) throw new Error(error.message);
    return Boolean(data);
}

export async function signUp(id, password) {
    if (typeof password !== "string" || password.length < 12)
        throw new Error("비밀번호는 12자 이상 입력하세요.");
    const available = await checkUsernameAvailable(id);
    if (!available)
        throw new Error("이미 사용 중인 ID입니다.");
    const { data, error } = await supabase.auth.signUp({
        email: accountEmail(id),
        password
    });
    if (error) throw new Error(error.message);
    if (!data.session || !data.user)
        throw new Error("실습 프로젝트 인증 설정(이메일 확인 비활성화)을 확인하세요.");
    return data.user;
}

export async function saveProfile(user, id, name, birth) {
    const { error } = await supabase
        .from("edu_member_profiles")
        .insert({
            id: user.id,
            username: normalizeId(id),
            name: name.trim(),
            birth_date: birth ?? ""
        });
    if (error) throw new Error(error.message);
}

export async function updateProfileName(userId, name) {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 20)
        throw new Error("이름은 1~20자로 입력하세요.");
    const { error } = await supabase
        .from("edu_member_profiles")
        .update({ name: trimmed })
        .eq("id", userId);
    if (error) throw new Error(error.message);
}

export async function login(id, password) {
    if (typeof password !== "string" || !password)
        throw new Error("ID 또는 비밀번호를 확인하세요.");
    const { data, error } =
        await supabase.auth.signInWithPassword({
            email: accountEmail(id),
            password
        });
    if (error || !data.session)
        throw new Error("ID 또는 비밀번호를 확인하세요.");
    return data.user;
}

export async function logout() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error("로그아웃 실패. 다시 시도하세요.");
}

export async function currentUser() {
    const { data, error } = await supabase.auth.getUser();
    return error ? null : data.user;
}

export async function currentProfile(userId) {
    if (!userId) return null;
    const { data, error } = await supabase
        .from("edu_member_profiles")
        .select("id, username, name, birth_date, created_at")
        .eq("id", userId)
        .maybeSingle();
    return error ? null : data;
}

export async function currentMember() {
    const user = await currentUser();
    if (!user) return null;
    const profile = await currentProfile(user.id);
    return { user, profile };
}

export function onAuthChange(callback) {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        callback(session);
    });
    return () => subscription.unsubscribe();
}

export const signIn = login;
export const signOut = logout;