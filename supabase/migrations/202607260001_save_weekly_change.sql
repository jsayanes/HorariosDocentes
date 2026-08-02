-- Un único cambio base por semana; las clases extraordinarias no comparten
-- esa identidad y pueden coexistir dentro de la misma semana.
alter table public.weekly_changes
  drop constraint if exists weekly_changes_user_id_week_start_base_class_id_key;

create unique index if not exists weekly_changes_one_base_change_per_week
  on public.weekly_changes (user_id, week_start, base_class_id)
  where base_class_id is not null;

-- Mantiene atómica la semántica de ScheduleRepository#saveWeeklyChange:
-- un movimiento/cancelación reemplaza cualquier cambio previo de esa clase.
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
    group_id, subject_id, institution_id, day_of_week, time_slot_id, color, notes
  ) values (
    p_change ->> 'id', v_user_id, v_change_type, v_week_start,
    nullif(p_change ->> 'base_class_id', ''), nullif(p_change ->> 'academic_year_id', ''),
    nullif(p_change ->> 'group_id', ''), nullif(p_change ->> 'subject_id', ''),
    nullif(p_change ->> 'institution_id', ''), nullif(p_change ->> 'day_of_week', ''),
    nullif(p_change ->> 'time_slot_id', ''), nullif(p_change ->> 'color', ''),
    nullif(p_change ->> 'notes', '')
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
    color = excluded.color,
    notes = excluded.notes;
end;
$$;

grant execute on function public.save_weekly_change(jsonb) to authenticated;
