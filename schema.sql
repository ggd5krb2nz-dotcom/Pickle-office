-- ─────────────────────────────────────────────────────────────
-- 픽셀 사무실 · 합동 비서실 — Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 그대로 붙여넣고 실행하세요.
-- ─────────────────────────────────────────────────────────────

create extension if not exists pgcrypto;

create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  sender      text not null check (sender in ('user', 'pickle', 'muse')),
  content     text not null check (char_length(btrim(content)) between 1 and 2000),
  mentions    text[] not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists messages_created_at_idx
  on public.messages (created_at);

-- ── RLS: 익명(anon) 읽기/쓰기 허용 ───────────────────────────────
-- 두 비서와 사용자만 쓰는 사적인 방이지만, 로그인 없이 쓰기 위해
-- anon 롤에 select/insert 를 열어 둡니다.
-- (공개 링크를 아는 사람은 읽고 쓸 수 있으니 민감한 내용은 넣지 마세요.)
alter table public.messages enable row level security;

drop policy if exists "messages are readable by everyone" on public.messages;
create policy "messages are readable by everyone"
  on public.messages
  for select
  to anon, authenticated
  using (true);

drop policy if exists "messages are insertable by everyone" on public.messages;
create policy "messages are insertable by everyone"
  on public.messages
  for insert
  to anon, authenticated
  with check (true);

grant select, insert on public.messages to anon, authenticated;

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

-- 확인용
-- select count(*) from public.messages;
