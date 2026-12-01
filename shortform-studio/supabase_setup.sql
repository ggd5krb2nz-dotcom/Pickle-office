-- ─────────────────────────────────────────────────────────────
-- 숏폼레시피 스튜디오 — Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 이 파일 내용을 그대로 붙여넣고 RUN 하세요.
--   https://supabase.com/dashboard/project/ehhuplgtmjhqlzqbjput/sql/new
-- (앱은 로그인한 사용자(authenticated)만 reel_plans 를 읽고 씁니다)
-- ─────────────────────────────────────────────────────────────

create extension if not exists pgcrypto;

-- ── 1. 기획안 테이블 ───────────────────────────────────────────
create table if not exists public.reel_plans (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  status      text not null default 'requested' check (status in ('requested', 'completed')),
  brief       jsonb not null default '{}'::jsonb,
  plan        jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists reel_plans_created_at_idx
  on public.reel_plans (created_at desc);

create index if not exists reel_plans_status_idx
  on public.reel_plans (status);

-- ── 2. RLS: 로그인한 사용자(authenticated)만 허용 ──────────────
-- 로그인 전(anon/publishable 키)에는 행이 하나도 보이지 않고 INSERT 도 거부됩니다.
alter table public.reel_plans enable row level security;

drop policy if exists "reel plans readable by signed-in users"  on public.reel_plans;
drop policy if exists "reel plans insertable by signed-in users" on public.reel_plans;
drop policy if exists "reel plans updatable by signed-in users"  on public.reel_plans;
drop policy if exists "reel plans deletable by signed-in users"  on public.reel_plans;

create policy "reel plans readable by signed-in users"
  on public.reel_plans for select to authenticated
  using (auth.uid() is not null);

create policy "reel plans insertable by signed-in users"
  on public.reel_plans for insert to authenticated
  with check (auth.uid() is not null);

create policy "reel plans updatable by signed-in users"
  on public.reel_plans for update to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "reel plans deletable by signed-in users"
  on public.reel_plans for delete to authenticated
  using (auth.uid() is not null);

-- anon(비로그인) 권한은 회수하고, authenticated 에만 부여합니다.
revoke all on public.reel_plans from anon;
grant select, insert, update, delete on public.reel_plans to authenticated;

-- ── 3. updated_at 자동 갱신 ───────────────────────────────────
create or replace function public.touch_reel_plans_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists reel_plans_touch_updated_at on public.reel_plans;
create trigger reel_plans_touch_updated_at
  before update on public.reel_plans
  for each row execute function public.touch_reel_plans_updated_at();

-- ── 4. Realtime: 피클이 plan 을 채우면 앱이 바로 반영 ──────────
alter table public.reel_plans replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reel_plans'
  ) then
    alter publication supabase_realtime add table public.reel_plans;
  end if;
end $$;

-- ── 확인용 ────────────────────────────────────────────────────
-- select id, title, status, created_at from public.reel_plans order by created_at desc;
-- 비로그인 상태에서 아래가 401/빈 배열이면 정상입니다:
--   curl "https://ehhuplgtmjhqlzqbjput.supabase.co/rest/v1/reel_plans?select=id&limit=1" \
--        -H "apikey: <publishable key>"
