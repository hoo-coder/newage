# 웹 오락실 회원 기능 명세서

## 1. 문서 개요
- **목적**: `docs/member-plan.md`의 기획을 바탕으로 회원 가입, 로그인, 로그아웃, 마이페이지 및 메인 내비게이션 연동을 구현하기 위한 상세 기능 명세 정의
- **제외 범위**: 이메일/휴대폰 본인인증, 비밀번호 찾기/재설정, OAuth 소셜 로그인, 생년월일 형식/연령 검증, 프로필 정보 수정(이름·생년월일·비밀번호 변경), 회원 탈퇴, 기존 게임 규칙 변경
- **연계 문서**:
  - 기획서: `docs/member-plan.md`
  - 기능 명세: `docs/member-spec.md`
  - DB 스키마: `docs/member-schema.sql`

---

## 2. 기능 요구사항 (Functional Requirements)

| ID | 분류 | 요구사항명 | 상세 설명 | 우선순위 |
| :--- | :--- | :--- | :--- | :--- |
| FR-M01 | 회원가입 | 4개 항목 입력 | ID(`username`), 이름(`name`), 생년월일(`birth_date`), 비밀번호(`password`) 4개 입력 필드를 제공한다. | 필수 |
| FR-M02 | 회원가입 | 가상 정보 안내 | 가입 화면에 실제 개인정보 대신 가상 정보만 입력하도록 안내 문구를 상시 표시한다. | 필수 |
| FR-M03 | 회원가입 | 생년월일 무검증 | `birth_date` 입력값에 대해 날짜 형식, 유효 범위, 연령 제한 등 어떠한 검증도 수행하지 않는다. | 필수 |
| FR-M04 | 회원가입 | ID 중복 방지 | 가입 요청 전 또는 DB 저장 시 `username` 중복 여부를 확인하고, 이미 존재하는 ID면 오류 메시지를 표시한다. | 필수 |
| FR-M05 | 회원가입 | 비밀번호 길이 제한 | 비밀번호는 **12자 이상**이어야 하며, 12자 미만 입력 시 가입 요청을 차단하고 안내 메시지를 표시한다. | 필수 |
| FR-M06 | 로그인 | ID·비밀번호 로그인 | 오직 ID(`username`)와 비밀번호(`password`)만으로 로그인을 처리한다. | 필수 |
| FR-M07 | 로그아웃 | 세션 종료 | 로그아웃 버튼 클릭 시 현재 세션을 종료하고 메인(`index.html`) 또는 비로그인 상태로 전환한다. | 필수 |
| FR-M08 | 마이페이지 | 회원 정보 조회 | 로그인된 회원의 ID, 이름, 생년월일 및 내 게임 점수 요약을 표시한다. 비로그인 시 로그인 페이지로 안내한다. | 필수 |
| FR-M09 | 내비게이션 | 메인 헤더 버튼 연동 | `index.html` 상단에 채팅방 입장, 멀티 대전 입장과 함께 로그인 상태별(가입·로그인 / 마이페이지·로그아웃) 버튼을 표시한다. | 필수 |
| FR-M10 | 호환성 | 기존 게임·랭킹 보존 | 기존 게임 3종, `ranking.html`, `lib/scores.js`, `lobby.html`, `games/rps/multi.html`의 기존 동작을 깨뜨리지 않는다. | 필수 |

---

## 3. 인증 및 데이터 모델 설계

### 3.1 인증 방식 (Supabase Auth 활용안)
- 기존 프로젝트가 `lib/supabase.js`를 사용하므로 Supabase Auth + 프로필 테이블(`member_profiles`) 구조를 기본안으로 사용한다.
- 사용자는 화면에서 **ID만 입력**하며, 내부적으로 `toInternalEmail(username)` 헬퍼(예: `${username}@member.example.com`)를 사용해 Supabase Auth 이메일 필드에 매핑한다. (`.local` 등 비표준 도메인 거절을 피하기 위해 표준 도메인 형식 사용)
- 내부 가상 이메일 형식은 UI에 노출하지 않으며, Supabase Auth 설정에서 **이메일 인증(Confirm Email) 비활성화**를 전제로 한다.
- 비로그인 상태에서 ID 중복 확인 시 다른 회원의 `birth_date` 등이 노출되지 않도록 `member_profiles` 전체 `SELECT` 대신 **전용 RPC 함수(`check_username_available`)**를 통해 사용 가능 여부(`boolean`)만 반환한다.

### 3.2 회원 프로필 및 점수 연동 스키마
```ts
interface MemberProfile {
  id: string;          // auth.users.id (UUID, PK)
  username: string;    // 회원 ID (UNIQUE, NOT NULL, 4~20자 [a-z0-9_])
  name: string;        // 가상 이름 (NOT NULL, 1~20자, 중복 허용)
  birth_date: string;  // 생년월일 (검증 없이 자유 문자열 저장, NULL 또는 빈 문자열 허용)
  created_at: string;  // 가입 일시 (TIMESTAMPTZ)
}
```
- **점수 테이블(`scores`) 연동**: 기존 `scores` 테이블(`nickname`, `game`, `score`, `created_at`)에 선택적 컬럼 `user_id` (`UUID`, `NULL` 허용, `auth.users.id` 참조)를 추가한다. 비회원은 `user_id = NULL`로 기존처럼 저장되고, 로그인 회원은 `user_id`를 함께 저장해 동명이인과 무관하게 본인 전적을 조회한다.

### 3.3 유효성 검증 규칙
1. **ID (`username`)**:
   - 앞뒤 공백 제거(`trim()`) 후 소문자 변환(`toLowerCase()`)
   - **4~20자 영문 소문자·숫자·밑줄(`_`)만 허용** (`^[a-z0-9_]{4,20}$`)
   - DB `UNIQUE` 제약 및 `check_username_available` RPC로 중복 가입 차단
2. **이름 (`name`)**:
   - `trim()` 후 **1~20자** 필수 (중복 허용)
3. **생년월일 (`birth_date`)**:
   - **검증 없음**: `"2000-01-01"`, `"20000101"`, `"비공개"`, `""` 등 어떤 문자열이든 그대로 저장
4. **비밀번호 (`password`)**:
   - `password.length >= 12` 필수 (11자 이하 시 오류 반환)

---

## 4. 모듈별 인터페이스 명세

### 4.1 `lib/auth.js`
| 함수명 | 매개변수 | 반환값 | 설명 |
| :--- | :--- | :--- | :--- |
| `checkUsernameAvailable(username)` | `username: string` | `Promise<boolean>` | `member_profiles`에서 해당 `username` 존재 여부를 조회해 사용 가능 여부 반환 |
| `signUpMember({ username, name, birthDate, password })` | 가입 정보 객체 | `Promise<{ user, profile }>` | 비밀번호 12자 이상 및 ID 중복 검사 후 가입 + 프로필 생성 |
| `signInMember({ username, password })` | 로그인 정보 객체 | `Promise<{ user, profile }>` | ID를 내부 식별자로 변환해 비밀번호 로그인 수행 |
| `signOutMember()` | 없음 | `Promise<void>` | 현재 로그인 세션 종료 |
| `getCurrentMember()` | 없음 | `Promise<{ user, profile } \| null>` | 현재 세션과 프로필을 조회, 미로그인 시 `null` 반환 |
| `onAuthStateChanged(callback)` | `(member) => void` | `() => void` | 인증 상태 변경 구독 및 해제 함수 반환 |

### 4.2 `lib/member-nav.js`
- `index.html`의 상단 내비게이션 컨테이너(예: `#member-nav` 또는 `.topbar-nav` 내 회원 영역)에 연결한다.
- **비로그인 시 렌더링**:
  - `회원가입` 링크 (`auth/signup.html`)
  - `로그인` 링크 (`auth/login.html`)
- **로그인 시 렌더링**:
  - `마이페이지 (이름)` 링크 (`auth/profile.html`)
  - `로그아웃` 버튼 (클릭 시 `signOutMember()` 호출 후 UI 갱신)
- **상시 유지 링크**:
  - `⚔️ 멀티 대전 입장` (`games/rps/multi.html`)
  - `💬 채팅방 입장` (`lobby.html`)
  - `🏆 랭킹` (`ranking.html`)
- **모바일 레이아웃(`320px~899px`)**: 버튼 수 증가 시 가로 스크롤이 생기지 않도록 `.topbar-nav` 줄바꿈(`flex-wrap`) 및 터치 영역(`44×44px` 이상)을 보장한다.

### 4.3 `lib/member-scores.js`
- 기존 `lib/scores.js`의 `saveScore(nickname, game, score)` 및 `topScores(game)`을 변경하지 않고 유지한다.
- 로그인 회원이 게임 점수를 기록하거나 마이페이지에서 본인 기록을 조회할 수 있도록 보조 함수를 제공한다.
  - `saveMemberScore(game, score, nicknameOverride?)`: 로그인 시 `user_id`와 회원 `name`(또는 수정된 별명)을 함께 `scores` 테이블에 저장
  - `getMemberScores(userId)`: `scores` 테이블에서 `user_id` 기준으로 해당 회원의 게임별 최근 점수/최고 점수 조회
  - `getDefaultPlayerName()`: 로그인 상태이면 회원 `name` 반환, 비로그인 시 `null` 반환 (채팅방·멀티 대전·점수 등록 UI에서 기본값 자동 채움용)

---

## 5. 페이지별 화면 및 동작 명세

### 5.1 회원가입 (`auth/signup.html`, `auth/signup.js`)
- **입력 폼**: ID(`#username`), 이름(`#name`), 생년월일(`#birth-date`, `type="text"`), 비밀번호(`#password`, `minlength="12"`).
- **상태 안내**: ID 중복 확인 결과 및 비밀번호 12자 이상 안내를 `#auth-status` (`role="status"`, `aria-live="polite"`)에 표시.
- **제출 동작**:
  1. 클라이언트 1차 검증 (`username` 정규식 `^[a-z0-9_]{4,20}$`, `name` 1~20자 확인, `password.length >= 12` 확인, `birth_date`는 검증하지 않음)
  2. `checkUsernameAvailable(username)` 호출 → 중복 시 `"이미 사용 중인 ID입니다."` 표시 후 중단
  3. `signUpMember(...)` 호출 → 성공 시 **자동 로그인 상태로 `index.html`로 이동** (세션이 즉시 생성되지 않은 예외 상황에서만 안내 후 `auth/login.html`로 이동)

### 5.2 로그인 (`auth/login.html`, `auth/login.js`)
- **입력 폼**: ID(`#username`), 비밀번호(`#password`).
- **제출 동작**:
  1. ID·비밀번호 공백 여부만 확인
  2. `signInMember({ username, password })` 호출
  3. 성공 시 `index.html`로 이동, 실패 시 `"ID 또는 비밀번호가 올바르지 않습니다."` 표시

### 5.3 마이페이지 (`auth/profile.html`, `auth/profile.js`)
- **접근 제어**: 페이지 로드 시 `getCurrentMember()`가 `null`이면 로그인 안내 메시지 및 `auth/login.html` 이동 버튼을 표시(또는 리다이렉트).
- **표시 항목**:
  - 회원 ID, 이름, 생년월일(저장된 값 그대로), 가입일
  - 게임별(`rps`, `tetris`, `blackjack`) 내 최고 점수/최근 기록
  - 빠른 이동 버튼: `오락실 홈`, `채팅방 입장`, `멀티 대전 입장`, `로그아웃`

---

## 6. 에러 처리 및 테스트 체크리스트

### 6.1 주요 예외 케이스
- 이미 존재하는 ID로 가입 시도 → 중복 오류 메시지 출력, 가입 차단
- 11자 이하 비밀번호로 가입 시도 → `"비밀번호는 12자 이상이어야 합니다."` 출력, 가입 차단
- 생년월일에 임의 문자열(예: `"미입력"`, `"19991231"`, 빈 값) 입력 → 검증 오류 없이 정상 가입
- 잘못된 ID 또는 비밀번호로 로그인 시도 → 일반화된 실패 메시지 출력
- 비로그인 상태에서 `auth/profile.html` 직접 접속 → 오류 없이 로그인 안내 표시

### 6.2 구현 후 검증 체크리스트
- [ ] 회원가입 4개 항목(ID, 이름, 생년월일, 비밀번호) 정상 동작
- [ ] 생년월일 무검증 동작 확인
- [ ] ID 중복 가입 차단 확인
- [ ] 비밀번호 12자 미만 차단 / 12자 이상 허용 확인
- [ ] ID + 비밀번호 로그인 및 로그아웃 확인
- [ ] `index.html`에서 가입·로그인·로그아웃·마이페이지·채팅방·멀티 대전 버튼 동작 확인
- [ ] 기존 게임 3종, `ranking.html`, `lobby.html`, `games/rps/multi.html` 정상 동작 확인
