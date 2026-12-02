-- ─────────────────────────────────────────────────────────────
-- 지피(gp) 작성자 추가 — messages.sender CHECK 제약 갱신
-- Supabase 대시보드 → SQL Editor 에 그대로 붙여넣고 실행하세요.
--
-- 처음 만든 messages 테이블은 sender 에 아래 CHECK 를 갖고 있습니다.
--   check (sender in ('user', 'pickle', 'muse'))
-- 그래서 'gp'(지피)로 저장하면 23514(check_violation) 오류가 납니다.
-- 아래를 실행하면 'gp'까지 저장됩니다. (기존 대화는 그대로 남습니다)
-- ─────────────────────────────────────────────────────────────

-- 1) 지금 어떤 CHECK 제약이 걸려 있는지 눈으로 확인 (선택)
select conname, pg_get_constraintdef(oid) as def
from pg_constraint
where conrelid = 'public.messages'::regclass
  and contype = 'c';

-- 2) sender 를 검사하는 CHECK 제약을 이름과 상관없이 모두 제거
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.messages'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%sender%'
  loop
    execute format('alter table public.messages drop constraint %I', c.conname);
  end loop;
end $$;

-- 3) 'gp'를 포함한 제약을 다시 만듭니다.
alter table public.messages
  add constraint messages_sender_check
  check (sender in ('user', 'pickle', 'muse', 'gp'));

-- 4) 확인: 아래가 0 rows (오류 없음)면 정상입니다.
--    (앱에서 지피 작성자로 메시지를 보내 보면 바로 확인됩니다)
