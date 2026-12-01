/* ─────────────────────────────────────────────────────────────
   숏폼레시피 스튜디오 — 연결 설정
   ─────────────────────────────────────────────────────────────
   합동 비서실(pickle-office)과 같은 Supabase 프로젝트를 씁니다.
   · SUPABASE_URL / SUPABASE_ANON_KEY : 프로젝트 주소와 publishable 키
   · TABLE        : 기획안 테이블 (supabase_setup.sql 기본값: reel_plans)
   · AUTH_KEY     : 브라우저에 저장되는 로그인 세션 이름
                    합동 비서실과 같은 값을 써서, 한 번 로그인하면
                    같은 오리진(ggd5krb2nz-dotcom.github.io)의 두 앱이
                    로그인 상태를 함께 씁니다.

   ※ publishable(anon) 키는 공개되어도 되는 키입니다.
     실제 접근 제어는 Supabase 테이블 RLS 정책이 담당합니다.
   ───────────────────────────────────────────────────────────── */

window.STUDIO_CONFIG = {
  SUPABASE_URL: "https://ehhuplgtmjhqlzqbjput.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_ZI6Rmcw0GgwDtPjH8nUJgg_8NSZCtjl",
  TABLE: "reel_plans",
  AUTH_KEY: "pickle-office.auth.v1"
};
