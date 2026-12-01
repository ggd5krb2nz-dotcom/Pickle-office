-- ─────────────────────────────────────────────────────────────
-- 숏폼레시피 스튜디오 — 랜딩페이지 테이블 (landing_pages)
-- Supabase 대시보드 → SQL Editor 에 이 파일 내용을 그대로 붙여넣고 RUN 하세요.
--   https://supabase.com/dashboard/project/ehhuplgtmjhqlzqbjput/sql/new
--
-- 권한 설계
--   · authenticated(로그인한 윤영 님) : 모든 행 조회·추가·수정·삭제
--   · anon(로그인 없는 손님)          : status = 'published' 인 행만 조회
--     → 공개하기를 누른 페이지만 lp.html?id=… 로 열립니다.
--   · 이 파일은 reel_plans(릴스 기획안)와 따로 실행해도 되고, 함께 실행해도 됩니다.
-- ─────────────────────────────────────────────────────────────

create extension if not exists pgcrypto;

-- ── 1. 랜딩페이지 테이블 ──────────────────────────────────────
create table if not exists public.landing_pages (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  status      text not null default 'requested'
              check (status in ('requested', 'completed', 'published')),
  brief       jsonb not null default '{}'::jsonb,   -- 질문 9단계 답변
  page_data   jsonb,                                -- 완성된 페이지 데이터(또는 커스텀 HTML)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists landing_pages_created_at_idx
  on public.landing_pages (created_at desc);

create index if not exists landing_pages_status_idx
  on public.landing_pages (status);

-- 공개 주소(lp.html?id=…)는 id 로 한 행만 찾습니다 (primary key 라 이미 인덱스가 있습니다).

-- ── 2. RLS ───────────────────────────────────────────────────
alter table public.landing_pages enable row level security;

drop policy if exists "landing pages readable by signed-in users"  on public.landing_pages;
drop policy if exists "landing pages insertable by signed-in users" on public.landing_pages;
drop policy if exists "landing pages updatable by signed-in users"  on public.landing_pages;
drop policy if exists "landing pages deletable by signed-in users"  on public.landing_pages;
drop policy if exists "landing pages readable by anon when published" on public.landing_pages;

-- 로그인한 사용자: 전부 가능
create policy "landing pages readable by signed-in users"
  on public.landing_pages for select to authenticated
  using (auth.uid() is not null);

create policy "landing pages insertable by signed-in users"
  on public.landing_pages for insert to authenticated
  with check (auth.uid() is not null);

create policy "landing pages updatable by signed-in users"
  on public.landing_pages for update to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "landing pages deletable by signed-in users"
  on public.landing_pages for delete to authenticated
  using (auth.uid() is not null);

-- 비로그인 손님: 공개(published)한 행만 읽기
create policy "landing pages readable by anon when published"
  on public.landing_pages for select to anon
  using (status = 'published');

-- ── 3. 테이블 권한 ───────────────────────────────────────────
revoke all on public.landing_pages from anon;
grant select on public.landing_pages to anon;                      -- RLS가 published 행만 통과시킴
grant select, insert, update, delete on public.landing_pages to authenticated;

-- ── 4. updated_at 자동 갱신 ──────────────────────────────────
create or replace function public.touch_landing_pages_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists landing_pages_touch_updated_at on public.landing_pages;
create trigger landing_pages_touch_updated_at
  before update on public.landing_pages
  for each row execute function public.touch_landing_pages_updated_at();

-- ── 5. Realtime (피클이 page_data를 채우면 앱 목록이 바로 갱신) ──
alter table public.landing_pages replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'landing_pages'
  ) then
    alter publication supabase_realtime add table public.landing_pages;
  end if;
end $$;

-- ── 확인용 ────────────────────────────────────────────────────
-- select id, title, status, created_at from public.landing_pages order by created_at desc;
--
-- 비로그인 조회 확인(공개한 행만 나와야 정상):
--   curl "https://ehhuplgtmjhqlzqbjput.supabase.co/rest/v1/landing_pages?select=id,status" \
--        -H "apikey: <publishable key>"
