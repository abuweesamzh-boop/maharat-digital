-- شغّل هذا الملف مرة واحدة في Supabase ← SQL Editor (إذا شغّلت learn_integration.sql سابقاً)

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
