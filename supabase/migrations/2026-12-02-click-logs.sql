-- ─────────────────────────────────────────────────────────────
-- 멤버 클릭 통계 (2026-12-02) — 멤버-클릭통계.md 1번
-- 전문가 찾기·멤버 페이지·글의 멤버 버튼 클릭(프로필 조회·명함·홈페이지·문의·참관)을 기록합니다.
-- 개인정보 없음(멤버 이름·액션·페이지·유입 채널·기기·세션 난수). 1년 지나면 자동 삭제.
-- SQL Editor 에 전체를 붙여넣고 Run 하세요. (새 프로젝트는 schema.sql 에 같은 내용이 포함됨)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.click_logs (
  id uuid primary key default gen_random_uuid(),
  member text not null check (char_length(member) between 1 and 30),
  action text not null check (action in ('profile_view', 'namecard', 'homepage', 'contact', 'visitor')),
  page text check (page is null or char_length(page) <= 200),
  channel text check (channel is null or char_length(channel) <= 40),
  channel_label text check (channel_label is null or char_length(channel_label) <= 60),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 100),
  device text check (device is null or device in ('mobile', 'desktop')),
  session text check (session is null or char_length(session) <= 40),
  created_at timestamptz not null default now()
);
create index if not exists click_logs_created_at on public.click_logs (created_at desc);
create index if not exists click_logs_member on public.click_logs (member, created_at desc);

alter table public.click_logs enable row level security;
drop policy if exists "anyone can log click" on public.click_logs;
create policy "anyone can log click" on public.click_logs for insert with check (true);
drop policy if exists "admin read clicks" on public.click_logs;
create policy "admin read clicks" on public.click_logs for select using (public.is_admin());
drop policy if exists "admin delete clicks" on public.click_logs;
create policy "admin delete clicks" on public.click_logs for delete using (public.is_admin());

-- 폭주 제한: 같은 세션 10분 60건, 전체 1분 300건
create or replace function public.click_logs_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if new.session is not null then
    select count(*) into n from public.click_logs where session = new.session and created_at > now() - interval '10 minutes';
    if n >= 60 then raise exception 'too many clicks' using errcode = 'P0001'; end if;
  end if;
  select count(*) into n from public.click_logs where created_at > now() - interval '1 minute';
  if n >= 300 then raise exception 'too many clicks' using errcode = 'P0001'; end if;
  return new;
end;
$$;
drop trigger if exists click_logs_rate_limit on public.click_logs;
create trigger click_logs_rate_limit before insert on public.click_logs for each row execute function public.click_logs_rate_limit();

-- 보존: 1년 지난 로그 삭제 (기존 purge_old_inquiries 에 합침)
create or replace function public.purge_old_inquiries()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer; m integer;
begin
  with gone as (
    delete from public.inquiries
    where (status = 'done' and created_at < now() - interval '90 days')
       or created_at < now() - interval '365 days'
    returning 1
  ) select count(*) into n from gone;
  with gone2 as (
    delete from public.click_logs where created_at < now() - interval '365 days' returning 1
  ) select count(*) into m from gone2;
  return n + m;
end;
$$;
