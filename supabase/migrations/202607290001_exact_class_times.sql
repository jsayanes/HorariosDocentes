-- Intervalos exactos opcionales para conservar compatibilidad con las clases
-- existentes, que continúan obteniendo su horario desde time_slot_id.
alter table public.base_classes
  add column if not exists start_time time,
  add column if not exists end_time time;

alter table public.base_classes
  add constraint base_classes_exact_time_range
  check (
    (start_time is null and end_time is null)
    or (start_time is not null and end_time is not null and start_time < end_time)
  );

alter table public.weekly_changes
  add column if not exists start_time time,
  add column if not exists end_time time;

alter table public.weekly_changes
  add constraint weekly_changes_exact_time_range
  check (
    (start_time is null and end_time is null)
    or (start_time is not null and end_time is not null and start_time < end_time)
  );

-- Extiende la escritura atómica existente sin cambiar su contrato público.
create or replace function public.save_weekly_change(p_change jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_change_type text := p_change ->> 'change_type';
  v_week_start date := (p_change ->> 'week_start')::date;
  v_base_class_id text := p_change ->> 'base_class_id';
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if v_change_type not in ('move', 'cancellation', 'extra') then raise exception 'invalid change type'; end if;
  if extract(isodow from v_week_start) <> 1 then raise exception 'week_start must be monday'; end if;

  if v_change_type <> 'extra' then
    delete from public.weekly_changes
    where user_id = v_user_id
      and week_start = v_week_start
      and base_class_id = v_base_class_id
      and id <> p_change ->> 'id';
  end if;

  insert into public.weekly_changes (
    id, user_id, change_type, week_start, base_class_id, academic_year_id,
    group_id, subject_id, institution_id, day_of_week, time_slot_id,
    start_time, end_time, color, notes
  ) values (
    p_change ->> 'id', v_user_id, v_change_type, v_week_start,
    nullif(p_change ->> 'base_class_id', ''), nullif(p_change ->> 'academic_year_id', ''),
    nullif(p_change ->> 'group_id', ''), nullif(p_change ->> 'subject_id', ''),
    nullif(p_change ->> 'institution_id', ''), nullif(p_change ->> 'day_of_week', ''),
    nullif(p_change ->> 'time_slot_id', ''),
    nullif(p_change ->> 'start_time', '')::time,
    nullif(p_change ->> 'end_time', '')::time,
    nullif(p_change ->> 'color', ''), nullif(p_change ->> 'notes', '')
  )
  on conflict (user_id, id) do update set
    change_type = excluded.change_type,
    week_start = excluded.week_start,
    base_class_id = excluded.base_class_id,
    academic_year_id = excluded.academic_year_id,
    group_id = excluded.group_id,
    subject_id = excluded.subject_id,
    institution_id = excluded.institution_id,
    day_of_week = excluded.day_of_week,
    time_slot_id = excluded.time_slot_id,
    start_time = excluded.start_time,
    end_time = excluded.end_time,
    color = excluded.color,
    notes = excluded.notes;
end;
$$;
