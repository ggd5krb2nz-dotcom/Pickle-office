# 🎬 숏폼레시피 스튜디오

숏폼 대행사 **숏폼레시피** 전용 릴스 기획 스튜디오입니다.
14단계 질문으로 요청을 남기면, 피클이 **기획안 · 대본 · 장면별 촬영·편집표 · 외주서 · 검수**까지 채워 넣고,
그 결과를 이 앱에서 3개 탭(기획안 / 촬영·편집 / 검수·레퍼런스)으로 읽고 복사할 수 있습니다.

2026-12-01에는 **🌐 랜딩페이지 만들기**(9단계 질문 → 가게 소개 페이지 한 장 → PC/휴대폰 미리보기 → 고치기 → 내부 링크)를 추가했습니다.
영상이 데려온 손님이 머무를 페이지까지 이 앱에서 한 번에 만듭니다. (아래 6번 항목)

- **주소**: https://ggd5krb2nz-dotcom.github.io/Pickle-office/shortform-studio/
- **전체 로그인 잠금 (2026-12-02)**: 기획안·랜딩·사진·저장 데이터는 로그인한 계정만 봅니다. 랜딩 주소(`lp.html?…`)도 세션이 없으면 스튜디오 로그인 화면으로 돌아갑니다.
- **정적 사이트**: 빌드 없음. `index.html` 하나로 동작하고 GitHub Pages로 배포됩니다.
- **로그인 잠금**: Supabase Auth 이메일 + 비밀번호(`signInWithPassword`). 회원가입 화면은 없습니다.
- **세션 공유**: 합동 비서실(`pickle-office`)과 같은 오리진·같은 세션 키를 써서, 한쪽에 로그인하면 다른 쪽도 열립니다.
- **저장소 위치**: GitHub Pages가 이미 켜져 있는 `Pickle-office` 저장소의 `shortform-studio/` 폴더로 배포되었습니다
  (연결된 GitHub 앱에 저장소 생성 권한이 없어 새 저장소를 만들 수 없었습니다). 따로 `shortform-studio` 저장소로 옮기고 싶다면
  새 Public 저장소를 만든 뒤 https://github.com/apps/pickle/installations/new 에서 그 저장소를 추가하고 이 폴더를 그대로 옮기면 됩니다.

![숏폼레시피 스튜디오 미리보기](docs/preview-studio.png)

## 1. 처음 한 번만 — Supabase 설정

합동 비서실과 **같은 Supabase 프로젝트**(`ehhuplgtmjhqlzqbjput`)를 씁니다. 테이블만 추가하면 됩니다.

1. https://supabase.com/dashboard/project/ehhuplgtmjhqlzqbjput/sql/new 를 엽니다.
2. [`supabase_setup.sql`](./supabase_setup.sql) 내용을 그대로 붙여넣고 **RUN**.
   - `public.reel_plans` 테이블, 인덱스, `updated_at` 자동 갱신 트리거, Realtime publication,
     그리고 **`authenticated` 사용자만** SELECT/INSERT/UPDATE/DELETE 할 수 있는 RLS 정책이 한 번에 설정됩니다.
   - 랜딩페이지를 쓰려면 [`supabase_lp_setup.sql`](./supabase_lp_setup.sql)도 같은 방법으로 한 번 실행해 주세요(아래 6-3).
3. 계정은 이미 있습니다(`cruxw@naver.com`). **Authentication → Providers → Email**에서
   **Allow new users to sign up** 이 꺼져 있는지 확인해 주세요. (켜져 있으면 publishable 키를 아는 누구나
   `signUp` API로 계정을 만들 수 있습니다. RLS는 '로그인한 사람'에게 열려 있으므로 이 스위치까지 꺼야 실제로 잠깁니다.)

> `js/config.js`의 URL·publishable 키는 이미 채워져 있습니다. publishable(anon) 키는 브라우저에 노출되는
> 공개 키이고, 실제 접근 제어는 `supabase_setup.sql`의 RLS 정책이 담당합니다.

## 2. 쓰는 법

| 단계 | 하는 일 |
| --- | --- |
| ① 새 기획안 만들기 | 14단계 질문(플랫폼 → 업종·브랜드 → 주제 → 형식 → 길이 → 타겟 → 소구점 → 첫 3초 훅 → 출연 → 소스·장소 → CTA → 말투 → 레퍼런스 → 추가 요청). 진행률 `1/14 ~ 14/14`, 이전·다음·건너뛰기 |
| ② 피클에게 기획안 요청하기 | 마지막 단계에서 제목을 정하고 요청 → `reel_plans`에 `status: 'requested'`로 저장 |
| ③ 채팅방에서 알리기 | 안내 토스트의 문장 **`방금 넣은 기획안 짜줘!`** 를 피클 채팅방에 보냅니다 |
| ④ 완성 확인 | 피클이 `plan`을 채우면 목록 배지가 **완료됨**으로 바뀌고, 3개 탭 뷰어가 열립니다 (Realtime + 새로고침) |
| ④-2 붙여넣기(가장 쉬운 길) | 피클이 채팅으로 보내준 **plan JSON**을 상세 화면의 `기획안 JSON 붙여넣기`(또는 `기획안 JSON 수정`)에 그대로 붙이고 저장하면 `status: completed` 로 바뀝니다. 피클이 직접 이 앱에 들어와(로그인 세션 공유) 저장해도 됩니다. |
| ⑤ 복사 | `사장님께 보내기`(정리본) · `대본 복사` · `캡션 복사` · `촬영/편집 외주서 복사` |

`[샘플]` 기획안은 DB에 저장되지 않는 내장 예시입니다. 로그인 직후 저장소가 비어 있어도 모든 화면을 볼 수 있습니다.

## 3. 피클이 기획안을 채우는 방법 (plan JSON)

`reel_plans` 한 행이 기획안 하나입니다.

| 컬럼 | 설명 |
| --- | --- |
| `id` | uuid, 자동 |
| `title` | 제목 (앱이 자동 생성, 14단계에서 수정 가능) |
| `status` | `'requested'` → `'completed'` |
| `brief` | 14단계 입력값 (jsonb) |
| `plan` | 완성 기획안 (jsonb, 피클이 채움) |
| `created_at` / `updated_at` | 자동 |

### brief (요청값)
```json
{
  "platform": "인스타그램 릴스",
  "brand": "업종 · 브랜드명",
  "topic": "영상 주제 / 소재",
  "format": "알려 주기 | 후기·사례 | 비교·반전 | 꿀팁 | 일상·공감",
  "length": "15초 | 30초 | 45초 | 60초",
  "audience": "타겟 시청자",
  "selling": "핵심 소구점(숫자·근거)",
  "hook": "손해형 | 공감형 | 지적형 | 수치형 | 비밀형 | AI 추천",
  "appearance": "얼굴 공개 | 출연자 0 — 손·제품 인서트 100 | 목소리만",
  "sources": "촬영 가능 소스·장소",
  "cta": "행동 유도",
  "tone": "가벼운 존댓말 | 친근한 반말 | 신뢰감 있는 전문가 톤",
  "reference": "@계정 또는 링크",
  "extra": "추가 요청사항"
}
```

### plan (피클이 채우는 값) — 표준 구조
`js/sample-plan.js`의 `plan` 객체가 그대로 예시입니다. 모든 키는 선택이지만, 표준 구조대로 넣으면 앱이 가장 예쁘게 보여 줍니다.
없는 키는 화면에서 조용히 빼고, 문자열로만 넣어도(`"script": "1. ...\n2. ..."`) 읽을 수 있게 만들어 두었습니다.

```json
{
  "one_liner": "한 줄 요약",
  "format": "알려 주기",
  "length": "30초 · 7장면",
  "reference": "@계정 (어떤 장치를 살렸는지)",
  "platform": "인스타그램 릴스",
  "summary": {
    "reference_devices": [{ "title": "살린 장치", "reference": "레퍼런스가 한 일", "ours": "내 대본에 어떻게 옮겼는지" }],
    "core_message": "핵심 메시지 한 문장",
    "selling_points": ["소구점 1", "소구점 2"],
    "hook3s": { "line": "첫 3초 대사", "screen": "첫 3초 화면", "caption": "첫 3초 자막" },
    "cta": "마지막 행동 유도",
    "must_inserts": ["꼭 넣을 장면 1", "꼭 넣을 장면 2"],
    "thumbnail": { "main": "썸네일 문구", "sub": "작은 문구" },
    "aspect": "9:16 · 1080×1920 · 30fps · 30초",
    "outro": "마무리 방식"
  },
  "hook_candidates": [
    { "type": "손해형", "line": "첫 문장", "screen": "화면", "caption": "자막", "picked": true }
  ],
  "script": [
    { "no": 1, "time": "0.0~2.6초", "section": "훅", "line": "대사" }
  ],
  "caption": "본문 캡션 (줄바꿈 포함)",
  "hashtags": ["#해시태그1", "#해시태그2"],
  "thumbnail_guide": { "text": "썸네일 문구", "note": "배치·폰트 안내" },
  "outro_music": { "outro": "마지막 멘트", "music": "배경음악 추천" },
  "shots": [
    {
      "no": 1, "time": "0.0~2.6초",
      "shoot": { "screen": "화면", "how": "찍는 법", "phone": "폰 설정", "direction": "디렉팅" },
      "edit": { "device": "장치", "cut": "컷", "caption": "자막", "effect": "효과", "transition": "전환", "intent": "기획의도" }
    }
  ],
  "prep": {
    "items": ["준비물"],
    "outfit": "의상",
    "background": "촬영 배경",
    "order": ["촬영 순서 1", "촬영 순서 2"],
    "gear": ["장비"]
  },
  "outsourcing": { "shoot_script": "촬영 외주서 전문", "edit_script": "편집 외주서 전문" },
  "edit_spec": {
    "size": "9:16 · 1080×1920 · 30fps",
    "main_font": "메인 폰트",
    "accent_font": "강조 폰트",
    "caption_rules": ["자막 규칙"],
    "music": "배경음악",
    "color": "색감",
    "cut_transition": "컷·전환·속도",
    "ending": "엔딩"
  },
  "review": {
    "hook_checks": [{ "section": "첫 3초", "check": "체크 항목", "ok": true }],
    "selling_point_steps": [{ "step": "1. 항목", "check": "확인 내용" }],
    "references": [{
      "account": "@레퍼런스",
      "description": "레퍼런스 설명",
      "cuts": [{ "cut": "1~2컷", "reference": "레퍼런스에서 한 일", "apply": "내 영상에 옮기기" }],
      "link": "https://..."
    }]
  }
}
```

### 채워 넣는 SQL 예시 (Supabase SQL Editor 또는 psql)

```sql
update public.reel_plans
set plan = $json$
{
  "one_liner": "한 줄 요약",
  "summary": { "core_message": "핵심 메시지" },
  "script": [{ "no": 1, "time": "0.0~2.6초", "section": "훅", "line": "대사" }]
}
$json$::jsonb,
    status = 'completed'          -- updated_at 은 트리거가 자동으로 갱신합니다
where id = '기획안-uuid';
```

### 피클이 plan 을 넣는 방법 (둘 다 가능)
1. **앱 안에서**: 로그인 상태에서 요청됨 기획안을 열면 나오는 `기획안 JSON 붙여넣기` 버튼 → plan JSON 붙여넣기 → 저장.
   (피클이 피클 채팅으로 JSON을 보내면 윤영 님이 붙여넣어도 되고, 피클이 브라우저로 이 앱에 들어와 직접 저장해도 됩니다.)
2. **Supabase SQL Editor 에서**: 아래처럼 UPDATE.

앱은 `requested` 상태의 기획안을 열어 두고 있어도 위 UPDATE가 들어오면 Realtime으로 감지해
자동으로 **완료됨** 배지와 기획안 탭을 보여 줍니다. (Realtime이 막힌 환경에서는 `새로고침` 버튼)

```sql
update public.reel_plans
set plan = $json$
{
  "one_liner": "한 줄 요약",
  "summary": { "core_message": "핵심 메시지" },
  "script": [{ "no": 1, "time": "0.0~2.6초", "section": "훅", "line": "대사" }]
}
$json$::jsonb,
    status = 'completed'          -- updated_at 은 트리거가 자동으로 갱신합니다
where id = '기획안-uuid';
```

## 4. 파일 구조

```
index.html                         화면 마크업 (로그인 게이트 + 앱 셸)
css/styles.css                     화이트 + 라벤더(#6C5CE7) 디자인 · 반응형 · 인쇄 스타일
js/config.js                       Supabase URL · publishable 키 · 테이블 · 세션 키
js/auth.js                         Supabase Auth 로그인 게이트 (signInWithPassword · getSession · signOut)
js/app.js                          홈 · 14단계 위자드 · 상세 4탭 뷰어 · 복사 · Realtime
js/studio3.js                      3단계 모듈 — 선택지 카드·말로 하기(음성) · 대본 5단계 진행 · 대본 인라인 수정 표 · 훅 5유형 비교 · 외주서·규격 탭
js/sample-plan.js                  [샘플] 기획안 (plan JSON 표준 예시)
js/landing-samples.js              랜딩페이지 레퍼런스 시안 15종 (업종 분류 · DB 저장 없음)
js/ref-reco.js                     따라 하기 쉬운 레퍼런스 추천 (업종·손님·영상 종류·말투 점수)
js/landing-render.js               랜딩페이지 생성기 (테마 12종 · 미리보기·공개 페이지·HTML 다운로드가 같이 씀)
assets/lp/{theme}.jpg              업종별 기본 예시 사진 12장 (경량 JPEG, 화면에 '예시 사진' 표시)
js/landing.js                      랜딩페이지 만들기 화면 (9단계 위자드 · 미리보기 · 고치기 · 공개)
js/reel-refs.js                    🔥 터진 릴스 레퍼런스 데이터 (4단계 구조 · 21개 + 한 줄 결론)
js/reel-analyze.js                 🔍 터진 릴스 뜯어보기 (분석 요청 폼 · 7가지 상세 · 지표 원칙 · 위자드 연결)
js/reel-library.js                 🔥 터진 릴스 레퍼런스 화면 (검색 · 업종 칩 · 상세 · 위자드 연결)
js/ad-check.js                     의료·법률 광고 규정 & 과장 표현 검수 (규칙 · 하이라이트 · 대체 표현 · 실시간 갱신)
css/reels.css                      레퍼런스 카드(9:16) · 상세 모달 스타일
css/landing.css                    랜딩페이지 화면 스타일 (손님용 페이지 스타일은 landing-render.js 안에)
lp.html                            랜딩 페이지 보기 (로그인 전용 — lp.html?id=… / lp.html?sample=pilates)
js/vendor/supabase-2.58.0.min.js   supabase-js v2 UMD 빌드 (MIT, 런타임 CDN 의존 없음)
supabase_setup.sql                 reel_plans 테이블 · RLS(authenticated 전용) · 트리거 · Realtime
supabase_lp_setup.sql              landing_pages 테이블 · RLS(authenticated 전체 / anon은 published만) · 트리거
```

## 4-1. 3단계 기능 (2026-12-02)

- **선택지 카드 + 직접 입력 + 말로 하기**: 14단계 모든 질문에 카드가 먼저 나오고, 카드를 고르면 아래 입력칸에 값이 들어가 바로 고칠 수 있습니다. 마이크 버튼(Web Speech API, ko-KR)으로 말해서 채울 수 있고, 지원하지 않는 브라우저에서는 안내 문구가 나옵니다.
- **대본 5단계 진행 표시**: ① 레퍼런스 보고 각도·첫 문장 정하기 ② 대본 쓰기 ③ 흐름 다듬기 ④ 지어낸 말·금액 검사 ⑤ 맞춤법·길이 맞추기 — 단계별 %·예상 소요, 진행 상태는 브라우저에 저장되고 `#saved` 카드와 요청됨 화면에서 다시 볼 수 있습니다. `미리보기(시뮬레이션)`으로 채워지는 과정을 재생해 볼 수 있습니다.
- **대본 인라인 수정 표**: 장면·시간 구간·역할·대사를 한 표로 보고, 대사를 누르면 그 자리에서 수정됩니다. 글자 수에 맞춰 자막 줄바꿈(최대 14자)과 시간 구간(초)이 자동으로 다시 계산되고, `대본 저장`으로 DB(`plan.script`)에 반영됩니다.
- **훅 바꾸기**: 손해형·공감형·지적형·수치형·비밀형 버튼으로 업종·주제에 맞는 첫 문장과 첫 2초 화면·자막 후보를 뽑아 비교표에 쌓고, 고른 후보를 장면 1~2와 첫 3초에 적용합니다.
- **외주서·규격 탭**: 촬영 준비·장비 기준, 촬영 외주서, 편집 납품 규격·자막·썸네일 규칙, 편집 외주서, 지어낸 숫자·후기 검사 체크리스트, 9:16 안전영역을 모아 복사할 수 있습니다.
- **캡션 복사**: `캡션+태그` / `캡션만` / `해시태그만`으로 나눠 복사합니다.

## 5. 참고

- **로그인 없이는 아무것도 보이지 않습니다**: 세션 확인 전에는 `reel_plans`·`landing_pages`를 조회하지도 않고,
  `html.is-locked` 상태로 앱을 화면에서 감춥니다. `lp.html`도 세션이 없으면 로그인 화면으로 돌아갑니다.
  서버 쪽에서도 RLS와 `revoke … from anon`이 비로그인 키 접근을 거부합니다(`supabase_lp_lock.sql`).
- **비밀번호 재설정**은 Supabase 대시보드 → Authentication → Users 에서 하면 됩니다.
- **샘플 지우기**: `js/sample-plan.js`를 비우면 홈의 샘플 카드가 자동으로 사라집니다.
- **폰트**: Pretendard(CDN) → 없으면 시스템 폰트로 자연스럽게 대체됩니다.
- 외부 CDN은 폰트 하나뿐이고, supabase-js는 저장소에 함께 들어 있습니다.

---

## 6. 🌐 랜딩페이지 만들기 (2026-12-01)

릴스가 데려온 손님이 머무를 **가게 소개 페이지 한 장**을 9개 질문으로 만듭니다.
만든 페이지는 **PC / 휴대폰(390px)** 으로 미리 보고, 고치고, 링크 하나로 공개합니다.

![랜딩페이지 만들기 미리보기](docs/preview-landing.png)

### 6-1. 흐름
| 단계 | 하는 일 |
| --- | --- |
| 질문 9개 | ① 가게 이름 ② 한 줄 소개 + 업종 태그 ③ 대표 메뉴·가격(4개, `가격은 상담 후에 알려 드려요`) ④ 다른 점 하나(`딱히 없어요`) ⑤ 손님 한마디(`정말 없어요` → 후기 섹션 생략) ⑥ 버튼(예약/문의/구매/찾아오기) + 링크·카톡·전화 ⑦ 주소·여는 시간(`온라인만 해요`, `시간은 문의로 안내해요`) ⑧ **실제 사진 올리기(대표·절차 4단계·CTA 옆 신뢰 사진·중고차 4컷) + 디자인 톤** ⑨ 최종 확인(사진 교체 체크) |
| 요청 | `피클에게 랜딩페이지 요청하기` → `landing_pages`에 `status: 'requested'` + 이 앱이 만든 `page_data` 초안 저장 |
| 미리보기 | PC / 휴대폰(390px) 토글. 실제 공개 페이지와 **같은 HTML**을 iframe으로 보여 줍니다 |
| 고치기 | 이름·소개·이야기·후기·메뉴·버튼·주소·시간·**사진(대표·절차·CTA 옆·중고차 4컷)**·색상 톤을 바로 수정 후 저장 |
| 링크 | `내부 링크 켜기` → `status: 'published'`. `lp.html?id=<uuid>` 주소가 생기고 **로그인한 계정에서만** 열립니다 |
| 내려받기 | `HTML 다운로드` — 스타일까지 들어 있는 한 장짜리 파일 (다른 호스팅에도 그대로 올릴 수 있음) |

### 6-2. 레퍼런스 시안 15종 — 업종 분류 필터 (로그인 후 미리보기 · 예시)

**업종 분류(lpCat)** — 시안 화면 위의 칩으로 바로 걸러 봅니다.

| 분류 | 들어가는 업종 | 시안 |
| --- | --- | --- |
| `trust` 신뢰·상담형 | 변호사·세무사·노무사 | `lawyer` 윤슬 법률사무소, `tax` 한결 세무회계 |
| `premium` 프리미엄 의료형 | 피부과·성형외과·의원 | `clinic` 바른결 한의원, `derma` 온유 피부과 |
| `beforeafter` 전후·사례형 | 인테리어·시공 | `interior` 선과 면 인테리어 |
| `evidence` 사례·증거형 | 중고차·수출 | `exportcar` 수출카 다이렉트, `usedcar` 든든 중고차(4컷) |
| `beauty` 뷰티·웰니스형 | 네일·필라테스 | `nail`, `pilates` |
| `life` 일상·체험형 | 카페·꽃집·펜션·사진관·세탁·교육 | `cafe`, `flower`, `stay`, `frame09`, `laundry`, `academy` |

| 키 | 이름 | 톤(구성) | 업종 | 분류 |
| --- | --- | --- | --- | --- |
| `pilates` | 숨 필라테스 | 크림 내추럴 (editorial) | 운동·스튜디오 | beauty |
| `nail` | 손끝 네일 | 로지 뷰티 (editorial) | 뷰티·네일 | beauty |
| `laundry` | 새하얀 세탁 | 클린 블루 (plain) | 청소·이사·생활 | life |
| `frame09` | FRAME/09 스튜디오 | 모던 다크 (studio) | 사진관·웨딩 | life |
| `cafe` | 온기 로스터리 | 웜 에스프레소 (banner) | 식당·카페 | life |
| `interior` | 선과 면 인테리어 | 스톤 그레이 (architect) | 인테리어·시공 | beforeafter |
| `clinic` | 바른결 한의원 | 세이지 민트 (clinical) | 병원·의원 | premium |
| `lawyer` | 윤슬 법률사무소 | 네이비 & 골드 (firm) | 전문직·상담 | trust |
| `exportcar` | 수출카 다이렉트 | 테크 블루 다크 (tech) | 자동차·수출 | evidence |
| `flower` | 아틀리에 블룸 | 소프트 피치 (botanical) | 꽃집·플라워 | life |
| `stay` | 윤슬 스테이 | 내추럴 샌드 (still) | 펜션·숙소 | life |
| `academy` | 숏폼레시피 아카데미 | 바이올렛 에이전시 (agency) | 교육·클래스 | life |
| `tax` | 한결 세무회계 | 네이비 & 골드 (firm) | 전문직·상담 | trust |
| `derma` | 온유 피부과 | 로지 뷰티 (editorial) | 병원·의원 | premium |
| `usedcar` | 든든 중고차 | 테크 블루 다크 (tech) | 자동차·중고차 | evidence |

- 테마는 **색만 다른 게 아니라 구성(layout)이 다릅니다** — 배너형 히어로, 격자형 특징, 카드형 섹션,
  숫자 밴드(stats), 모서리·타이포·메뉴 표현이 테마마다 달라요.
- 앱 안: 왼쪽 **🌐 랜딩페이지 만들기 → 레퍼런스 시안**
- 주소: `lp.html?sample=cafe` 처럼 키를 바꿔 열면 됩니다. (로그인 세션이 있어야 열립니다.)
- 카드 썸네일은 색 박스가 아니라 **실제 페이지를 iframe으로 그린 미니 프리뷰**이고, 카드마다 `예시` 배지가 붙습니다.
- `이 톤으로 시작`을 누르면 그 시안의 색·업종이 위자드에 미리 선택됩니다.

### 6-2-2. 2단계 — 실제 사진 우선 · 절차/CTA 사진 · 중고차 4컷 (2026-12-02, 자산 `?v=23`)

- **실제 사진이 가장 먼저**: 8번째 질문(사진·디자인) 맨 위에 `① 대표님 실제 사진이 가장 먼저예요` 안내와 업로드 칸을 둡니다.
  파일을 고르면 브라우저에서 **가로 1200px·세로 1600px 이하 JPEG(품질 0.82)로 줄여** `page_data`에 저장합니다(별도 스토리지 없음).
- **예시 배지**: 올리지 않은 칸은 업종 예시 사진을 쓰고 화면에 `예시` 배지를 붙입니다. 스톡 사진으로 실제 사례를 대체하지 않도록
  마지막 확인(9번째)과 `링크` 탭에 **사진 교체 확인** 목록(실제/예시·없음)을 띄웁니다.
- **절차(Process)**: 단계 이름 4개 + 단계별 사진. `landing-render.js`가 `Process` 섹션으로 그리고, 사진이 있으면 단계 아래에 붙입니다.
- **CTA 옆 신뢰 사진**: 마지막 CTA 카드 오른쪽에 `trust_image`를 배치합니다(없으면 `예시 사진` 표시).
- **중고차 4컷**: 업종에서 `자동차·중고차`/`자동차·수출`을 고르면 **사례당 4장**(전면 전신 / 측면·후면 / 계기판 / 엔진룸·손상 부위) 전용 칸과
  누락 안내가 뜨고, 렌더러는 2×2 갤러리로 그립니다. 사진이 빈 칸은 예시로 표시됩니다.
- **편집 화면**에서도 같은 칸으로 사진을 바꾸고 뺄 수 있고, 저장 전에는 페이지에 반영되지 않습니다.

`page_data`에 추가된 필드:
```json
{
  "trust_image": "data:image/jpeg;base64,…",
  "trust_caption": "실제 시공 현장",
  "process_title": "진행 절차",
  "process_note": "",
  "process_steps": [{ "t": "실측·상담", "d": "", "image": "data:image/jpeg;base64,…" }],
  "car_cases": [{
    "title": "2019 기아 K5 1.6T", "price": "1,250만원", "note": "무사고 · 8.2만km",
    "shots": { "front": "data:…", "side": "data:…", "dash": "data:…", "engine": "data:…" }
  }]
}
```

### 6-2-3. 따라 하기 쉬운 레퍼런스 추천 (릴스 · 랜딩 공통)

- `js/ref-reco.js`가 **업종 · 손님 유형 · 영상 종류 · 말투**로 `REEL_REFS`를 점수화해 후보 3개를 추천합니다.
- 카드마다 **추천 이유 / 따라 하기 쉬운 정도(쉬움·보통·도전) / 필요한 촬영 조건**을 표시하고
  **`다른 후보 다시 추천 ↻`** 로 다음 후보를 순환합니다.
- **`이 후보로 채우기`** 를 누르면 14단계 위자드의 주제·형식·길이·첫 3초·레퍼런스·추가 요청 칸이 바로 채워지고, 그 뒤에도 그대로 수정할 수 있습니다.
- 전문직 5유형을 카드 배지와 유형 필터로 드러냈습니다 — **정면 토킹형 · 시리즈형(법률) / 소비자 가이드형(의료) / 전후 비교형(인테리어) / 현장 토킹형 · 매물 가격 질문형(중고차)**.
  (`js/reel-refs.js`에 `subType` 추가, 법률 2편·피부과 1편·전후 1편·중고차 2편 신규)

### 6-3. Supabase 설정 (한 번만 + 잠금 SQL)
1. https://supabase.com/dashboard/project/ehhuplgtmjhqlzqbjput/sql/new
2. [`supabase_lp_setup.sql`](./supabase_lp_setup.sql) 전문을 붙여넣고 **RUN**.
   - `public.landing_pages` 테이블 + 인덱스 + `updated_at` 트리거 + Realtime
   - RLS: **authenticated는 전체 행 조회/추가/수정/삭제**, **anon은 권한 없음**
   - `revoke select on landing_pages from anon` — 비로그인 접근은 DB에서도 막습니다.
   - 이미 예전 파일을 실행했다면 [`supabase_lp_lock.sql`](./supabase_lp_lock.sql)을 한 번 더 실행해 주세요(공개 정책 제거 + anon SELECT 회수).
3. 실행 전에도 앱은 동작합니다: 목록이 **이 브라우저(localStorage)** 에만 저장되고, 공개 링크는 만들어지지 않습니다.

### 6-4. landing_pages 구조
| 컬럼 | 설명 |
| --- | --- |
| `id` | uuid, 자동 (`lp.html?id=…` 의 그 id) |
| `title` | 제목 (예: `숨 필라테스 랜딩페이지`) |
| `status` | `'requested'` → `'completed'` → `'published'` |
| `brief` | 9단계 답변 (jsonb) |
| `page_data` | 페이지 데이터 (jsonb) — 아래 구조. `page_data.html`에 완성 HTML을 넣어도 됩니다 |
| `created_at` / `updated_at` | 자동 |

```json
{
  "version": 1,
  "name": "숨 필라테스",
  "eyebrow": "울산 삼산동 · 소수정예 필라테스",
  "tagline": "한 명씩 봐 주는 필라테스,\n몸이 먼저 편해집니다",
  "theme": "cream | rose | clean | dark",
  "hero_image": "https://…",
  "story": { "title": "우리가 이렇게 하는 이유", "body": "…" },
  "features": [{ "t": "1:4 소수정예", "d": "한 타임 네 명까지만." }],
  "menu": [{ "name": "체험 수업 1회", "price": "20,000원", "note": "처음 오시는 분" }],
  "menu_note": "가격은 상담 후에 알려 드려요",
  "quote": { "text": "…", "from": "김O영 · 3개월째" },
  "cta": { "label": "예약하기", "href": "https://pf.kakao.com/_…", "kind": "kakao | link | phone" },
  "place": { "address": "울산 남구 …", "hours": "평일 07:00 – 21:00", "note": "일요일 휴무", "online_only": false },
  "contact": { "phone": "052-000-0000", "detail": "카카오톡 채널 @숨필라테스" }
}
```
`js/landing-samples.js`의 각 `page`가 그대로 예시입니다. 모든 키는 선택이고, 빠진 섹션은 그리지 않습니다.

### 6-5. 피클이 완성본을 넣는 방법
```sql
update public.landing_pages
set page_data = $json$ { "version": 1, "name": "…", "tagline": "…", "theme": "clean" } $json$::jsonb,
    status = 'completed'
where id = '페이지-uuid';
```
공개 중인 페이지를 고칠 때는 `status = 'published'`를 그대로 두고 `page_data`만 바꾸면 됩니다.

---

## 7. 🔥 터진 릴스 레퍼런스 (2026-12-02)

사이드바 **🔥 터진 릴스 레퍼런스** — 잘 터진 릴스의 구조를 **4단계**로 뜯어 둔 큐레이션 라이브러리입니다.

| 기능 | 내용 |
| --- | --- |
| 검색 | 캡션·자막·장면·대사·훅·적용 팁까지 한 번에 검색 (`견적`, `리무빙`, `3가지` 등) |
| 업종 칩 | 전체 · 외식·카페 · 뷰티 · 식품·커머스 · 의료·병원 · 인테리어·시공 · 전문직·상담 · 자동차·수출 · 꽃집·플라워 · 운동·생활 · 교육·클래스 |
| 카드 | 세로 **9:16** · TOP 배지 · 조회수(확인된 것만) · 첫 줄 후킹 문구 · 장면 수/길이/형식 · 4단계 뼈대 |
| 상세 | **7가지** — ① 첫 3초 후킹 ② 장면 구조 ③ 자막·대사 ④ 소리(음성·BGM·효과음) ⑤ 댓글 반응 ⑥ 왜 터졌는지 한 줄 결론 ⑦ 업종별 기획안 초안 |
| 연결 | **`이 초안으로 기획안 만들기 →`** → 14단계 기획 위자드에 주제·형식·길이·훅 스타일·레퍼런스가 자동으로 채워집니다 |
| 내 요청 | `+ 새 레퍼런스 분석 요청하기` → 릴스 링크·업종·좋아요·댓글·팔로워(+조회수 선택)를 저장하고, 피클이 채우면 카드에서 바로 열림 |

- 기본 내장 **21개** — 윤영 님이 보내주신 사례 3개(`꽃다발 꽃 이름부터 고르지 마세요`,
  `찝찝남 쿠팡 가성비 간식 TOP3`(조회 57만), `아들어디가 2,500원 밀키트`)와 업종별 패턴 분석 18개.
- 인스타 자동 크롤링이 아니라 **피클이 분석해 채우는 라이브러리**입니다(정적 사이트 한계).
  그래서 상단 **`+ 새 레퍼런스 분석 요청하기`**에서 **릴스 링크 + 업종 + 좋아요·댓글·팔로워(선택)**를 넣어 요청하고,
  요청은 이 브라우저(localStorage `sfs.reelreq.v1`)에 `요청됨`으로 쌓입니다. `요청 문구 복사`로 피클 채팅방에 붙여넣으면 됩니다.
- 피클이 보내준 결과는 상세의 **`분석 결과 붙여넣기`**에 JSON으로 넣으면 7가지가 채워지고 `분석 완료`로 바뀝니다.
  결과가 오기 전에도 **기본 구조 프리뷰**(4단계 뼈대)를 보여 줍니다.
- **지표 원칙**: 다른 계정의 조회수는 공개 지표로 확정할 수 없으면 비워 두고 **`확인 불가/비공개`**로 표시합니다.
  판단은 **좋아요·댓글·팔로워 대비 반응**(`(좋아요+댓글) ÷ 팔로워`)으로 합니다. 숫자를 모르면 지어내지 않습니다.
- 새 레퍼런스는 `js/reel-refs.js`의 `refs` 배열에 같은 모양으로 추가하면 바로 목록에 나타납니다(`verdict` = 한 줄 결론).

```js
{
  id: 'flower-name', title: '…', cat: '꽃집·플라워',
  hook: '첫 줄 문구\n(줄바꿈 그대로)', views: '57만' /* 모르면 '' */, top: true,
  len: '26초', scenes: 4, fmt: '꿀팁', tone: '손해형', src: '윤영 님 캡처 사례',
  tags: ['검색어'], 
  steps: [{ k: '01', name: '후킹', line: '실제 대사', why: '왜 먹혔는지' }, … 4개],
  lines: ['핵심 대사'],
  tip: '내 업종에 적용한다면 …',
  verdict: '왜 터졌는지 한 줄 결론',
  plan: { topic: '…', format: '꿀팁', length: '30초', hook: '손해형' }
}
```

## 8. 광고 규정 · 과장 표현 검수 (2026-12-02)

기획안 상세의 **기획안 탭(대본 표 위) · 외주서·규격 탭 · 검수·레퍼런스 탭**에서 자동으로 돌아갑니다.
대본을 그 자리에서 고치면 배지와 경고가 **실시간으로** 바뀝니다.

| 기준 | 걸리는 표현 |
| --- | --- |
| 의료법·의료광고 | `100%`(효과 문맥) · `완치` · `부작용 없음` · `무통` · `치료/효과/재생 보장` · `최고·최초·유일` · `전후 사진` · `무료 시술·파격 할인` |
| 변호사·전문직 | `무조건 승소` · `100% 무죄/합의` · `최고 승소율` · `전관` · `결과(형량·보상) 보장` |
| 일반 과장 | `무조건` · 효과 문맥의 `%` · `수익/절약 단정` · `최대·1위·완벽` · `만족도·재방문율·후기 N건` |

- 문제가 있으면 **경고 배지 + 걸린 문구 `<mark>` 하이라이트 + 안전한 대체 표현**을, 없으면 **`광고 규정·과장 표현 이상 없음`** 통과 상태를 보여 줍니다.
- 검사 대상은 **대본 · 캡션 · 해시태그 · 요약(핵심 메시지·소구점·첫 3초·썸네일)** 입니다.
  규격·촬영 지시문(자막 위치 22%, 밝기 최대, 인서트 100% 등)은 광고 문구가 아니라서 제외합니다.
- 금지 표현을 **언급만** 하는 문장(“‘완치’ 같은 표현은 쓰지 않았습니다”)은 통과시킵니다(오탐 방지).
- 규칙은 `js/ad-check.js`의 `RULES` 배열에서 문구·이유·대체 표현을 고치면 바로 반영됩니다.

- `page_data`에 새로 쓸 수 있는 키: `stats: [{ v: '24평', k: '기본 시공 기준' }]`(상단 숫자 밴드),
  `menu_title: '시공 항목과 기준 금액'`(메뉴 섹션 제목). 테마 목록은 `cafe · interior · clinic ·
  lawyer · exportcar · flower · stay · academy`가 추가되었습니다.
