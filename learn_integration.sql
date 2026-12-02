-- ============================================================
-- ربط الدروس التفاعلية بمنصة المهارات الرقمية (شغّله مرة واحدة في Supabase → SQL Editor)
-- آمن للتكرار: يمكن تشغيله أكثر من مرة.
-- ============================================================

-- 1) ربط الحصة/الاختبار بدرس أو اختبار تفاعلي
alter table public.class_sessions add column if not exists lesson_key text;

-- 2) دوال دخول الطالب: تُرجع الاسم فقط (لا تكشف أي بيانات أخرى من جدول الطلاب)
drop function if exists public.learn_classes();
create or replace function public.learn_classes()
returns table(id text, title text)
language sql security definer set search_path = public as $$
  select c.id::text, c.title from public.classes c order by c.created_at;
$$;
create or replace function public.learn_students(p_class text)
returns table(id text, full_name text)
language sql security definer set search_path = public as $$
  select s.id::text, s.full_name from public.students s where s.class_id::text = p_class order by s.full_name;
$$;
grant execute on function public.learn_classes() to anon, authenticated;
grant execute on function public.learn_students(text) to anon, authenticated;

-- 3) تقدّم المعمل الافتراضي
create table if not exists public.lab_progress (
  id bigint generated always as identity primary key,
  student_id text not null, student_name text, class_id text, class_name text,
  challenge_id text not null, lab text,
  stars int not null default 0, xp int not null default 0, attempts int not null default 0, hints int not null default 0,
  passed boolean not null default false, code text, passed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (student_id, challenge_id));
create index if not exists lab_progress_class_idx on public.lab_progress (class_id);

-- 4) نتائج أوراق العمل والاختبارات والدروس
create table if not exists public.mh_results (
  id bigint generated always as identity primary key,
  student_id text not null, student_name text, class_id text, class_name text,
  kind text not null,            -- worksheet | exam_written | exam_practical | lesson
  ref_id text not null,          -- مفتاح الدرس أو الاختبار
  title text, score numeric not null default 0, max numeric not null default 1,
  detail jsonb default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (student_id, kind, ref_id));
create index if not exists mh_results_class_idx on public.mh_results (class_id);

-- 5) فتح/إغلاق الاختبارات لكل فصل
create table if not exists public.mh_exam_access (
  exam_id text not null, class_id text not null, open boolean not null default false,
  primary key (exam_id, class_id));

-- 6) الصلاحيات
alter table public.lab_progress   enable row level security;
alter table public.mh_results     enable row level security;
alter table public.mh_exam_access enable row level security;
do $$ declare t text; begin
  foreach t in array array['lab_progress','mh_results','mh_exam_access'] loop
    execute format('drop policy if exists %I on public.%I', t||'_all', t);
    execute format('drop policy if exists %I on public.%I', t||'_anon', t);
    execute format('create policy %I on public.%I for all to authenticated using (true) with check (true)', t||'_all', t);
  end loop;
end $$;
-- الطالب (بدون تسجيل دخول) يقرأ ويكتب نتائجه في جدولين فقط، ويقرأ حالة الاختبارات فقط (لا يستطيع فتحها)
create policy lab_progress_anon on public.lab_progress for all to anon using (true) with check (true);
create policy mh_results_anon   on public.mh_results   for all to anon using (true) with check (true);
create policy mh_exam_access_anon on public.mh_exam_access for select to anon using (true);
-- ملاحظة: الطالب لا يستطيع قراءة جداول الطلاب أو الدرجات الرسمية؛ فقط الأسماء عبر الدالتين أعلاه.


-- 7) دخول الطالب من ملفه الشخصي (رمز QR) دون اختيار الاسم — يُرجع طالباً واحداً فقط لمن يملك الرمز
drop function if exists public.learn_by_token(text);
create or replace function public.learn_by_token(p_token text)
returns table(id text, full_name text, class_id text, class_name text)
language sql security definer set search_path = public as $$
  select s.id::text, s.full_name, s.class_id::text, c.title
  from public.students s left join public.classes c on c.id = s.class_id
  where s.parent_token::text = p_token and p_token is not null and length(p_token) > 8 limit 1;
$$;
grant execute on function public.learn_by_token(text) to anon, authenticated;

-- 8) الإعلانات والواجبات (مدرستي / مشروع / مهمة) تظهر في ملف الطالب
create table if not exists public.mh_announcements (
  id bigint generated always as identity primary key,
  class_id text,                       -- فارغ = لكل الفصول
  kind text not null default 'homework', -- homework | project | task | notice
  title text not null, body text, link text,
  due_date date, active boolean not null default true,
  created_at timestamptz not null default now());
alter table public.mh_announcements enable row level security;
drop policy if exists mh_ann_all on public.mh_announcements;
drop policy if exists mh_ann_anon on public.mh_announcements;
create policy mh_ann_all  on public.mh_announcements for all to authenticated using (true) with check (true);
create policy mh_ann_anon on public.mh_announcements for select to anon using (active);

-- 9) الصف الدراسي للفصل (أول/ثاني متوسط): يدخل طلاب الفصل مباشرة إلى صفهم
alter table public.classes add column if not exists grade text not null default '1';
drop function if exists public.learn_classes();
create or replace function public.learn_classes()
returns table(id text, title text, grade text)
language sql security definer set search_path = public as $$
  select c.id::text, c.title, c.grade from public.classes c order by c.created_at;
$$;
grant execute on function public.learn_classes() to anon, authenticated;
drop function if exists public.learn_by_token(text);
create or replace function public.learn_by_token(p_token text)
returns table(id text, full_name text, class_id text, class_name text, grade text)
language sql security definer set search_path = public as $$
  select s.id::text, s.full_name, s.class_id::text, c.title, c.grade
  from public.students s left join public.classes c on c.id = s.class_id
  where s.parent_token::text = p_token and p_token is not null and length(p_token) > 8 limit 1;
$$;
grant execute on function public.learn_by_token(text) to anon, authenticated;
