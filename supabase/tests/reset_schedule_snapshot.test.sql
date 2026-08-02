begin;
select plan(8);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
set local role authenticated;

select lives_ok($$
  select public.reset_schedule_snapshot('{"academicYears":[{"id":"year-reset","name":"Año reset","year":2027,"active":true}],"locations":[{"id":"location-reset","name":"Localidad reset"}],"institutions":[{"id":"institution-reset","location_id":"location-reset","name":"Institución reset","abbreviation":null,"color":null}],"subjects":[{"id":"subject-reset","name":"Materia reset","abbreviation":null,"color":null}],"groups":[{"id":"group-reset","institution_id":"institution-reset","subject_id":"subject-reset","name":"Grupo reset","color":null,"active":true}],"timeSlots":[{"id":"slot-reset","name":"Franja reset","shift":"morning","period_label":"1","start_time":"08:00:00","end_time":"09:00:00","sort_order":1,"active":true}],"baseClasses":[{"id":"base-reset","academic_year_id":"year-reset","group_id":"group-reset","subject_id":"subject-reset","institution_id":"institution-reset","time_slot_id":"slot-reset","day_of_week":"monday","start_time":null,"end_time":null,"color":null,"notes":null}],"weeklyChanges":[]}'::jsonb)
$$, 'A puede restablecer su snapshot completo');

select is((select count(*) from public.academic_years), 1::bigint, 'A conserva exactamente un año restablecido');
select is((select id from public.base_classes), 'base-reset', 'A recibe la clase base del snapshot');
select is((select count(*) from public.weekly_changes), 0::bigint, 'A elimina los cambios semanales anteriores');
select is((select count(*) from public.schedule_grid_settings), 1::bigint, 'reset no modifica la configuración de días');

select throws_ok($$
  select public.reset_schedule_snapshot('{"academicYears":[],"locations":[],"institutions":[],"subjects":[],"groups":[],"timeSlots":[],"baseClasses":[{"id":"base-invalid","academic_year_id":"missing","group_id":"missing","subject_id":"missing","institution_id":"missing","time_slot_id":"missing","day_of_week":"monday","start_time":null,"end_time":null,"color":null,"notes":null}],"weeklyChanges":[]}'::jsonb)
$$, '23503', null, 'una referencia inválida aborta el reset');
select is((select id from public.base_classes), 'base-reset', 'el fallo no deja un borrado parcial');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
set local role authenticated;
select is((select id from public.base_classes), 'base-b', 'reset de A no modifica los datos de B');

select * from finish();
rollback;
