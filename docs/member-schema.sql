-- 웹 오락실 실습용 회원 프로필 스키마 (edu_member_profiles)
-- 주의: 기존 scores / rooms 테이블은 변경하지 않습니다.
-- 실행: Supabase SQL Editor에서 사용자가 직접 검토 후 실행하세요.

create table if not exists public.edu_member_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  login_id text not null unique,
  display_name text not null,
  birth_date text not null default '',
  created_at timestamptz not null default now(),
  constraint edu_member_profiles_login_id_fmt check (login_id ~ '^[a-z0-9_]{3,20}$'),
  constraint edu_member_profiles_display_name_len check (char_length(btrim(display_name)) between 1 and 20)
);

-- 대소문자 구분 없는 ID 중복 방지 인덱스
create unique index if not exists edu_member_profiles_login_id_lower_uidx
  on public.edu_member_profiles (lower(login_id));

-- RLS 활성화
alter table public.edu_member_profiles enable row level security;

-- 권한 최소화: 비로그인(anon) 직접 조회/수정 차단, 인증 사용자(authenticated)는 display_name만 수정 허용
revoke all on table public.edu_member_profiles from anon, authenticated;
grant select, insert on table public.edu_member_profiles to authenticated;
grant update (display_name) on table public.edu_member_profiles to authenticated;

-- 정책 1: 내 회원 정보만 읽기
drop policy if exists "edu_member_profiles_select_own" on public.edu_member_profiles;
create policy "edu_member_profiles_select_own"
  on public.edu_member_profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- 정책 2: 내 회원 정보만 생성
drop policy if exists "edu_member_profiles_insert_own" on public.edu_member_profiles;
create policy "edu_member_profiles_insert_own"
  on public.edu_member_profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

-- 정책 3: 내 회원 정보만 수정 (컬럼 권한으로 name만 수정 가능)
drop policy if exists "edu_member_profiles_update_own" on public.edu_member_profiles;
create policy "edu_member_profiles_update_own"
  on public.edu_member_profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 비로그인/로그인 공통 ID 중복 확인용 RPC (프로필 다른 컬럼 비노출)
create or replace function public.check_username_available(p_username text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.edu_member_profiles
    where lower(login_id) = lower(btrim(coalesce(p_username, '')))
  );
$$;

revoke all on function public.check_username_available(text) from public;
grant execute on function public.check_username_available(text) to anon, authenticated;
