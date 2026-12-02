-- ─────────────────────────────────────────────────────────────
-- 픽셀 사무실 · 합동 비서실 — Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 그대로 붙여넣고 실행하세요.
-- (앱은 로그인한 사용자(authenticated)만 messages 를 읽고 씁니다)
-- ─────────────────────────────────────────────────────────────

create extension if not exists pgcrypto;

create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  sender      text not null check (sender in ('user', 'pickle', 'muse', 'gp')),
  content     text not null check (char_length(btrim(content)) between 1 and 2000),
  mentions    text[] not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists messages_created_at_idx
  on public.messages (created_at);

-- ── RLS: 로그인한 사용자(authenticated)만 읽기/쓰기 ─────────────
-- 로그인 전(anon 키)에는 행이 하나도 보이지 않고, INSERT 도 거부됩니다.
-- 로그인 게이트는 화면 장식이 아니라 이 정책으로 실제 보호됩니다.
alter table public.messages enable row level security;

drop policy if exists "messages are readable by everyone" on public.messages;
drop policy if exists "messages are insertable by everyone" on public.messages;
drop policy if exists "messages are readable by signed-in users" on public.messages;
drop policy if exists "messages are insertable by signed-in users" on public.messages;

create policy "messages are readable by signed-in users"
  on public.messages
  for select
  to authenticated
  using (auth.uid() is not null);

create policy "messages are insertable by signed-in users"
  on public.messages
  for insert
  to authenticated
  with check (auth.uid() is not null);

-- anon(비로그인) 권한은 회수하고, authenticated 에만 부여합니다.
revoke all on public.messages from anon;
grant select, insert on public.messages to authenticated;

-- ── Realtime: INSERT 구독 활성화 ────────────────────────────────
alter table public.messages replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ── 확인용 ──────────────────────────────────────────────────────
-- 로그인한 사용자로 앱에서 확인하거나, 대시보드에서:
-- select count(*) from public.messages;
--
-- 비로그인 상태에서 아래가 401/빈 배열이면 정상입니다:
--   curl "https://<project>.supabase.co/rest/v1/messages?select=id&limit=1" \
--        -H "apikey: <publishable key>"
