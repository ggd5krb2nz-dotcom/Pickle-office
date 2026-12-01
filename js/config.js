/* ─────────────────────────────────────────────────────────────
   픽셀 사무실 · 합동 비서실 — 연결 설정
   ─────────────────────────────────────────────────────────────
   아래 두 값을 채우면 실시간 채팅(실사용) 모드로 바뀝니다.
   비워 두면 "데모/미리보기 모드"로 이 브라우저에만 저장됩니다.

   SUPABASE_URL      : Supabase 프로젝트 URL  예) "https://abcdefghijklmnop.supabase.co"
   SUPABASE_ANON_KEY : Supabase anon(public) 키  예) "eyJhbGciOiJIUzI1NiIs..."

   ※ anon 키는 공개되어도 되는 키입니다. 실제 접근 제어는
     Supabase 테이블 RLS 정책이 담당합니다. (schema.sql 참고)
   ───────────────────────────────────────────────────────────── */

window.PICKLE_OFFICE_CONFIG = {
  SUPABASE_URL: "https://ehhuplgtmjhqlzqbjput.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_ZI6Rmcw0GgwDtPjH8nUJgg_8NSZCtjl",

  // 테이블 이름 (schema.sql 기본값과 동일)
  TABLE: "messages"
};
