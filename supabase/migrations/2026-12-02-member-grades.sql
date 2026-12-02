-- 멤버 등급 복수 보유 (2026-12-02) — 멤버-등급-복수.md 5번
-- members.grade(글 1개) → members.grades(배열). 한 멤버가 GOLD CLUB·GREEN CLUB·GREEN LIGHT 를 여러 개 가질 수 있다.
-- 실행 순서: 홈페이지 코드를 먼저 배포한 뒤 이 SQL 을 실행한다(코드는 두 형식을 모두 읽음).
-- 두 번 실행해도 안전하다.

-- 1) 배열 컬럼 추가 (허용값 3개만)
alter table public.members
  add column if not exists grades text[] not null default '{}';

alter table public.members drop constraint if exists members_grades_allowed;
alter table public.members
  add constraint members_grades_allowed
  check (grades <@ array['GOLD CLUB', 'GREEN CLUB', 'GREEN LIGHT']::text[]);

-- 2) 옛 grade 값을 배열로 옮기기 (grade 컬럼이 아직 있을 때만)
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'members' and column_name = 'grade') then
    update public.members
       set grades = array[grade]
     where grade is not null and grade <> '' and cardinality(grades) = 0;
    alter table public.members drop column grade;
  end if;
end $$;

-- 확인: select name, grades from public.members where cardinality(grades) > 0 order by sort_order;
-- 되돌리기(옛 코드로 돌아갈 때):
--   alter table public.members add column grade text;
--   update public.members set grade = grades[1] where cardinality(grades) > 0;
--   alter table public.members drop column grades;
