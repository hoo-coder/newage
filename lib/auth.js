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

export async function signIn(id, password) {
    if (typeof password !== "string" || !password)
        throw new Error("비밀번호를 입력하세요.");
    const { data, error } = await supabase.auth.signInWithPassword({
        email: accountEmail(id),
        password
    });
    if (error) throw new Error("ID 또는 비밀번호가 올바르지 않습니다.");
    return data.user;
}

export async function signOut() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error(error.message);
}
