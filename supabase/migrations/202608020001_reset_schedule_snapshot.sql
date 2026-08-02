-- Restablece todo el snapshot de un usuario en una única transacción PostgreSQL.
-- El usuario nunca llega desde el cliente: se toma exclusivamente de auth.uid().
create or replace function public.reset_schedule_snapshot(p_snapshot jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'authentication required';
  end if;

  if jsonb_typeof(p_snapshot) <> 'object'
    or jsonb_typeof(p_snapshot -> 'academicYears') is distinct from 'array'
    or jsonb_typeof(p_snapshot -> 'locations') is distinct from 'array'
    or jsonb_typeof(p_snapshot -> 'institutions') is distinct from 'array'
    or jsonb_typeof(p_snapshot -> 'subjects') is distinct from 'array'
    or jsonb_typeof(p_snapshot -> 'groups') is distinct from 'array'
    or jsonb_typeof(p_snapshot -> 'timeSlots') is distinct from 'array'
    or jsonb_typeof(p_snapshot -> 'baseClasses') is distinct from 'array'
    or jsonb_typeof(p_snapshot -> 'weeklyChanges') is distinct from 'array' then
    raise exception 'invalid schedule snapshot';
  end if;

  delete from public.weekly_changes where user_id = v_user_id;
  delete from public.base_classes where user_id = v_user_id;
  delete from public.student_groups where user_id = v_user_id;
  delete from public.institutions where user_id = v_user_id;
  delete from public.subjects where user_id = v_user_id;
  delete from public.time_slots where user_id = v_user_id;
  delete from public.locations where user_id = v_user_id;
  delete from public.academic_years where user_id = v_user_id;

  insert into public.academic_years (id, user_id, name, year, active)
  select id, v_user_id, name, year, active
  from jsonb_to_recordset(p_snapshot -> 'academicYears') as item(id text, name text, year integer, active boolean);

  insert into public.locations (id, user_id, name)
  select id, v_user_id, name
  from jsonb_to_recordset(p_snapshot -> 'locations') as item(id text, name text);

  insert into public.institutions (id, user_id, location_id, name, abbreviation, color)
  select id, v_user_id, location_id, name, abbreviation, color
  from jsonb_to_recordset(p_snapshot -> 'institutions') as item(id text, location_id text, name text, abbreviation text, color text);

  insert into public.subjects (id, user_id, name, abbreviation, color)
  select id, v_user_id, name, abbreviation, color
  from jsonb_to_recordset(p_snapshot -> 'subjects') as item(id text, name text, abbreviation text, color text);

  insert into public.student_groups (id, user_id, institution_id, subject_id, name, color, active)
  select id, v_user_id, institution_id, subject_id, name, color, active
  from jsonb_to_recordset(p_snapshot -> 'groups') as item(id text, institution_id text, subject_id text, name text, color text, active boolean);

  insert into public.time_slots (id, user_id, name, shift, period_label, start_time, end_time, sort_order, active)
  select id, v_user_id, name, shift, period_label, start_time, end_time, sort_order, active
  from jsonb_to_recordset(p_snapshot -> 'timeSlots') as item(id text, name text, shift text, period_label text, start_time time, end_time time, sort_order integer, active boolean);

  insert into public.base_classes (id, user_id, academic_year_id, group_id, subject_id, institution_id, time_slot_id, day_of_week, start_time, end_time, color, notes)
  select id, v_user_id, academic_year_id, group_id, subject_id, institution_id, time_slot_id, day_of_week, start_time, end_time, color, notes
  from jsonb_to_recordset(p_snapshot -> 'baseClasses') as item(id text, academic_year_id text, group_id text, subject_id text, institution_id text, time_slot_id text, day_of_week text, start_time time, end_time time, color text, notes text);

  insert into public.weekly_changes (id, user_id, change_type, week_start, base_class_id, academic_year_id, group_id, subject_id, institution_id, day_of_week, time_slot_id, start_time, end_time, color, notes)
  select id, v_user_id, change_type, week_start, base_class_id, academic_year_id, group_id, subject_id, institution_id, day_of_week, time_slot_id, start_time, end_time, color, notes
  from jsonb_to_recordset(p_snapshot -> 'weeklyChanges') as item(id text, change_type text, week_start date, base_class_id text, academic_year_id text, group_id text, subject_id text, institution_id text, day_of_week text, time_slot_id text, start_time time, end_time time, color text, notes text);
end;
$$;

grant execute on function public.reset_schedule_snapshot(jsonb) to authenticated;
