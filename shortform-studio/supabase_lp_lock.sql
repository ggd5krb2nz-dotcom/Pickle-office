-- ─────────────────────────────────────────────────────────────
-- 숏폼레시피 스튜디오 — 랜딩페이지 익명(anon) 접근 잠금 (2026-12-02)
-- 이미 supabase_lp_setup.sql 을 실행해 둔 프로젝트에 한 번만 실행하세요.
--   https://supabase.com/dashboard/project/ehhuplgtmjhqlzqbjput/sql/new
--
-- 이 두 줄이 없으면, 앱 화면은 로그인으로 막혀 있어도
-- publishable 키를 아는 사람이 REST API로 landing_pages 를 직접 읽을 수 있습니다.
-- (앱의 로그인 게이트 + 이 DB 잠금이 함께 있어야 실제로 잠깁니다.)
-- ─────────────────────────────────────────────────────────────

-- 1) 비로그인 공개 열람 정책 제거
drop policy if exists "landing pages readable by anon when published" on public.landing_pages;

-- 2) anon 역할의 테이블 SELECT 권한 회수
revoke select on public.landing_pages from anon;

-- 확인: 비로그인 조회가 401 이거나 빈 결과여야 정상
--   curl -i "https://ehhuplgtmjhqlzqbjput.supabase.co/rest/v1/landing_pages?select=id" \
--        -H "apikey: <publishable key>"
