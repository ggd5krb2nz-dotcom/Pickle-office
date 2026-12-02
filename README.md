# 🏢 픽셀 사무실 · 합동 비서실

윤영 님과 **피클**, 그리고 **뮤즈**·**지피**가 함께 쓰는 픽셀 사무실 콘셉트의 합동 비서실 웹페이지입니다.
위쪽은 도트 그래픽 사무실(책상 3개·모니터·커피머신·화분·회의 테이블), 아래쪽은 깔끔한 모던 채팅방으로
이루어진 하이브리드 UI이며, 모바일과 PC 모두에 맞춰 반응형으로 동작합니다.

![픽셀 사무실 장면](docs/preview-office.png)

- **정적 사이트**: 빌드 없이 `index.html` 하나로 실행됩니다. (GitHub Pages 배포)
- **로그인 잠금**: Supabase Auth 이메일 + 비밀번호로 로그인해야 방이 열립니다. 회원가입 화면은 없습니다.
  세션은 브라우저에 저장되어(`getSession`) 새로고침해도 유지되고, 헤더의 `로그아웃`으로 나갑니다.
- **실시간 채팅**: 로그인한 세션 토큰으로 Supabase `select` / `insert` / Realtime `postgres_changes` 구독.
  실시간이 끊기면 8초 폴링으로 이어집니다.
- **데모 모드**: `js/config.js`의 두 값이 비어 있으면 로그인 없이 이 브라우저(localStorage)에만 저장되는 미리보기로 동작합니다.

## 1. Supabase 준비 (4단계)

1. **SQL Editor**에서 [`schema.sql`](./schema.sql)을 실행합니다.
   `messages` 테이블과 **로그인한 사용자(authenticated)만** 읽고 쓸 수 있는 RLS 정책, Realtime publication이 한 번에 설정됩니다.
   > 이미 만든 DB에 지피(`gp`)를 더할 때는 [`migration_gp_sender.sql`](./migration_gp_sender.sql)만 실행하면 됩니다.
   > (`sender` CHECK 제약을 `'user' | 'pickle' | 'muse' | 'gp'`로 갱신합니다.)
2. **Authentication → Users → Add user** 에서 방에 들어올 계정을 직접 추가합니다.
   - Email: `cruxw@naver.com`
   - Password: 원하는 비밀번호
   - **Auto Confirm User** 체크 (메일 인증 없이 바로 로그인되게)
   > 앱에는 회원가입 UI가 없습니다. 계정은 여기서만 추가합니다.
3. **Authentication → Providers → Email** 에서 **Allow new users to sign up** 을 꺼 두세요.
   (켜져 있으면 publishable 키를 아는 누구나 `signUp` API로 계정을 만들 수 있습니다.
   RLS는 '로그인한 사람'에게 열려 있으므로 이 스위치까지 꺼야 방이 실제로 잠깁니다.)
4. **Project Settings → API**의 `Project URL`과 publishable(anon) 키를 [`js/config.js`](./js/config.js)에 넣습니다. (이미 채워져 있습니다.)

```js
window.PICKLE_OFFICE_CONFIG = {
  SUPABASE_URL: "https://xxxxxxxxxxxx.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_...",
  TABLE: "messages"
};
```

> publishable(anon) 키는 브라우저에 노출되는 공개 키입니다. 실제 접근 제어는 `schema.sql`의 RLS 정책이 담당합니다.

## 2. 쓰는 법

| 기능 | 설명 |
| --- | --- |
| 로그인 | 이메일·비밀번호 입력 → `들어가기`. 틀리면 카드가 흔들리며 이유가 표시됩니다. |
| `@피클` / `@뮤즈` / `@지피` 버튼 | 입력창 커서 위치에 멘션을 넣습니다. |
| 캐릭터(말풍선 칩) 클릭 | 그 캐릭터를 멘션하고, 사무실에서 호출 동작이 재생됩니다. |
| 작성자 전환 `나 · 피클 · 뮤즈 · 지피` | 각자의 브라우저에서 자기 이름으로 보냅니다. |
| Enter / Shift+Enter | 전송 / 줄바꿈 |
| 헤더 `로그아웃` | 세션을 지우고 로그인 화면으로 돌아갑니다(대화 내용도 화면에서 지워집니다). |

## 3. 파일 구조

```
index.html          화면 마크업 (로그인 게이트 + 앱)
css/styles.css      다크 로그인 카드 + 모던 채팅 + 반응형 레이아웃
js/config.js        Supabase URL / publishable 키
js/auth.js          Supabase Auth 로그인 게이트 (signInWithPassword · getSession · onAuthStateChange · signOut)
js/office.js        픽셀 사무실 Canvas 장면 · 캐릭터 애니메이션 · 상태
js/app.js           채팅 렌더링·전송, 로그인 후에만 select / insert / Realtime 구독
js/vendor/supabase-2.58.0.min.js   supabase-js v2 UMD 빌드 (런타임 CDN 의존 없음, MIT)
schema.sql          Supabase 테이블 · RLS(authenticated 전용) · Realtime 설정
migration_gp_sender.sql  기존 DB에 지피(gp) 작성자를 더할 때 띄는 CHECK 제약 갱신 SQL
```

## 4. 참고

- **로그인 없이는 아무것도 보이지 않습니다**: 앱은 세션을 확인하기 전 `messages`를 조회하지도 구독하지도 않고,
  `html.is-locked` 상태로 앱을 화면에서 감춥니다. 서버 쪽에서도 RLS가 anon 키의 접근을 거부합니다.
- **비밀번호 재설정**은 Supabase 대시보드 → Authentication → Users 에서 해당 사용자의 비밀번호를 바꾸면 됩니다.
- **계정 추가(뮤즈 등)**: 같은 화면에서 사용자를 더 만들면 됩니다. 두 사람이 함께 쓰는 방이라면
  `messages`에 `author_id` 컬럼을 두고 정책을 좁히는 편이 더 안전합니다.
- **캐릭터 바꾸기**: `js/office.js`의 `drawPickle` / `drawMuse` / `drawGp`, 색은 같은 파일의 `C` 팔레트에서 조정합니다.
- **테이블 이름 바꾸기**: `schema.sql`과 `js/config.js`의 `TABLE`을 같은 이름으로 바꾸면 됩니다.
- 외부 CDN을 쓰지 않습니다. supabase-js만 저장소에 함께 넣어 두었습니다(폰트는 시스템 폰트).
