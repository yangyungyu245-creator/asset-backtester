-- 커뮤니티 2단계 — 고정 닉네임·배지, 카테고리, 종목 태그, 백테스트 첨부, 신고·숨김, 스크랩
-- ⚠️ 아직 적용하지 않은 파일이다. Supabase 대시보드 → SQL Editor에서 한 번 실행한다.
--    실행 전 백업(Database → Backups)을 권장. 기존 글·댓글·좋아요 데이터는 그대로 유지된다.

-- 1) 프로필: 고정 닉네임 (실명·이메일은 노출하지 않는다)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  created_at timestamptz not null default now(),
  nickname_changed_at timestamptz,
  constraint nickname_format check (char_length(nickname) between 2 and 16 and nickname ~ '^[가-힣A-Za-z0-9_]+$')
);
create unique index if not exists profiles_nickname_lower on public.profiles (lower(nickname));

alter table public.profiles enable row level security;
create policy "profiles_read" on public.profiles for select using (true);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = user_id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = user_id);

-- 2) 글 확장: 카테고리, 종목 태그, 백테스트 첨부, 신고 누적·숨김
alter table public.free_posts
  add column if not exists category text not null default 'lounge',
  add column if not exists tickers text[] not null default '{}',
  add column if not exists attachment jsonb,
  add column if not exists report_count integer not null default 0,
  add column if not exists is_hidden boolean not null default false;

alter table public.free_posts
  drop constraint if exists free_posts_category_check;
alter table public.free_posts
  add constraint free_posts_category_check check (category in ('lounge', 'question', 'portfolio', 'journal'));

create index if not exists free_posts_tickers_gin on public.free_posts using gin (tickers);
create index if not exists free_posts_category_created on public.free_posts (category, created_at desc);

-- 숨김 글은 작성자 본인만 본다
drop policy if exists "free_posts_read" on public.free_posts;
create policy "free_posts_read" on public.free_posts
  for select using (is_hidden = false or auth.uid() = user_id);

-- 3) 신고: 사용자당 글 하나에 1회. 5회 누적 시 자동 숨김(운영자가 복구 가능)
create table if not exists public.free_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.free_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('advice', 'spam', 'abuse', 'privacy', 'other')),
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);
alter table public.free_reports enable row level security;
create policy "free_reports_insert_own" on public.free_reports for insert with check (auth.uid() = user_id);
create policy "free_reports_read_own" on public.free_reports for select using (auth.uid() = user_id);

create or replace function public.on_free_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.free_posts
     set report_count = report_count + 1,
         is_hidden = (report_count + 1) >= 5
   where id = new.post_id;
  return new;
end $$;

drop trigger if exists free_reports_after_insert on public.free_reports;
create trigger free_reports_after_insert after insert on public.free_reports
  for each row execute function public.on_free_report();

-- 4) 스크랩
create table if not exists public.free_scraps (
  post_id uuid not null references public.free_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.free_scraps enable row level security;
create policy "free_scraps_own" on public.free_scraps for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5) 배지 계산용 뷰 (활동량 집계 — 배지 규칙은 앱 코드에서 정한다)
create or replace view public.profile_stats as
select p.user_id,
       p.nickname,
       (select count(*) from public.free_posts fp where fp.user_id = p.user_id and fp.is_hidden = false) as post_count,
       (select count(*) from public.free_comments fc where fc.user_id = p.user_id) as comment_count,
       (select coalesce(sum(fp.like_count), 0) from public.free_posts fp where fp.user_id = p.user_id) as likes_received,
       (select count(*) from public.saved_simulations s where s.user_id = p.user_id) as backtests_saved,
       p.created_at
  from public.profiles p;
