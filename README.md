# 🏢 픽셀 사무실 · 합동 비서실

윤영 님과 **피클**, 그리고 **뮤즈**가 함께 쓰는 픽셀 사무실 콘셉트의 합동 비서실 웹페이지입니다.
위쪽은 도트 그래픽 사무실(책상·모니터·커피머신·화분·회의 테이블), 아래쪽은 깔끔한 모던 채팅방으로
이루어진 하이브리드 UI이며, 모바일과 PC 모두에 맞춰 반응형으로 동작합니다.

![픽셀 사무실 장면](docs/preview-office.png)

- **정적 사이트**: 빌드 없이 `index.html` 하나로 실행됩니다. (GitHub Pages 배포 가능)
- **실시간 채팅**: Supabase REST + Realtime(WebSocket) 구독. Realtime이 끊기면 자동 재연결 + 8초 폴링으로 이어집니다.
- **데모 모드**: `js/config.js`의 두 값이 비어 있으면 안내 배지와 함께 이 브라우저(localStorage)에만 저장되는 미리보기로 동작합니다.
- **입장 잠금**: 페이지를 열면 4자리 비밀번호 화면이 먼저 뜨고, 맞히면 채팅방과 픽셀 사무실이 열립니다.
  한 번 통과한 브라우저는 기억하고(그래서 매번 치지 않아도 됩니다), 헤더의 `잠금` 버튼으로 다시 잠급니다.

## 1. Supabase 연결 (3단계)

1. Supabase 프로젝트를 만들고 **SQL Editor**에서 [`schema.sql`](./schema.sql)을 그대로 실행합니다.
   (`messages` 테이블, anon 읽기/쓰기 RLS 정책, Realtime publication 설정이 한 번에 됩니다.)
2. **Project Settings → API**에서 `Project URL`과 `anon public` 키를 복사해
   [`js/config.js`](./js/config.js)에 붙여 넣습니다.

   ```js
   window.PICKLE_OFFICE_CONFIG = {
     SUPABASE_URL: "https://xxxxxxxxxxxx.supabase.co",
     SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6...",
     TABLE: "messages"
   };
   ```

3. 페이지를 새로고침하면 헤더 배지가 `DEMO` → `LIVE`로 바뀌고, 두 기기에서 동시에 대화가 보입니다.

> `anon` 키는 브라우저에 노출되는 공개 키입니다. 실제 접근 제어는 `schema.sql`의 RLS 정책이 담당합니다.

## 2. 쓰는 법

| 기능 | 설명 |
| --- | --- |
| `@피클` / `@뮤즈` 버튼 | 입력창 커서 위치에 멘션을 넣습니다. |
| 캐릭터(말풍선 칩) 클릭 | 그 캐릭터를 멘션하고, 사무실에서 호출 동작(`@호출 확인`)이 재생됩니다. |
| 작성자 전환 `나 · 피클 · 뮤즈` | 테스트와 실제 사용을 겸합니다. 각자의 브라우저에서 자기 이름으로 보내면 됩니다. |
| Enter / Shift+Enter | 전송 / 줄바꿈 |
| 사무실 상태 | `대기 중` · `작성 중` · `@호출 확인` — 메시지를 보내면 해당 캐릭터가 반응합니다. |
| 헤더 `잠금` | 인증을 지우고 잠금 화면으로 돌아갑니다. (다음에 열 때 비밀번호 필요) |

## 3. 파일 구조

```
index.html          화면 마크업
css/styles.css      모던 채팅 + 반응형 레이아웃
js/config.js        Supabase URL / anon 키 (여기만 채우면 실사용)
js/lock.js          입장 비밀번호(PIN) 잠금 · SHA-256 해시 비교 · 통과 상태 기억
js/office.js        픽셀 사무실 Canvas 장면 · 캐릭터 애니메이션 · 상태
js/app.js           채팅 렌더링, 전송, Supabase REST + Realtime 구독, 데모 저장소
schema.sql          Supabase 테이블 · RLS · Realtime 설정
```

## 4. 참고

- **입장 비밀번호 바꾸기**: `js/lock.js` 위쪽 `PIN_HASH` 값을 새 비밀번호의 SHA-256 해시로 바꾸면 됩니다.
  (해시는 `SALT` + 비밀번호 문자열 기준, 예: `printf 'pickle-office:v1:1234' | shasum -a 256`)
  비밀번호 원문은 소스에 남지 않습니다. 다만 4자리 숫자 해시는 소스를 본 사람이 오프라인으로 대입해 볼 수 있으니
  이 잠금은 '같은 화면을 잠깐 가리는' 용도로 보고, 대화 내용 자체의 보호는 Supabase 쪽(RLS·Auth)에서 담당하게 하세요.
- **개인정보 주의**: `schema.sql`은 편의를 위해 anon 롤에 읽기/쓰기를 열어 둡니다.
  링크를 아는 사람은 누구나 읽고 쓸 수 있으니 민감한 내용은 올리지 마세요.
  더 잠그려면 `messages`에 `auth` 기반 정책을 추가하거나 Supabase Auth 로그인을 붙이면 됩니다.
- **캐릭터 바꾸기**: `js/office.js`의 `drawPickle` / `drawMuse`, 색은 같은 파일의 `C` 팔레트에서 조정합니다.
- **테이블 이름 바꾸기**: `schema.sql`과 `js/config.js`의 `TABLE`을 같은 이름으로 바꾸면 됩니다.
- 외부 라이브러리·CDN을 쓰지 않습니다. (폰트는 시스템 폰트)
