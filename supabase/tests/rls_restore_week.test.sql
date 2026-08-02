begin;
select plan(46);

-- El rol y claim simulan una solicitud autenticada del PostgREST local.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
set local role authenticated;

select is((select count(*) from public.academic_years), 1::bigint, 'A sólo ve sus años');
select is((select count(*) from public.locations), 1::bigint, 'A sólo ve sus localidades');
select is((select count(*) from public.institutions), 1::bigint, 'A sólo ve sus instituciones');
select is((select count(*) from public.subjects), 1::bigint, 'A sólo ve sus materias');
select is((select count(*) from public.student_groups), 1::bigint, 'A sólo ve sus grupos');
select is((select count(*) from public.time_slots), 1::bigint, 'A sólo ve sus franjas');
select is((select count(*) from public.base_classes), 1::bigint, 'A sólo ve sus clases base');
select is((select count(*) from public.weekly_changes), 1::bigint, 'A sólo ve sus cambios semanales');
select is((select count(*) from public.schedule_grid_settings), 1::bigint, 'A sólo ve su configuración');
select is((select count(*) from public.locations where user_id = '00000000-0000-0000-0000-0000000000b2'), 0::bigint, 'A no ve B');

select lives_ok($$insert into public.locations(id,user_id,name) values ('location-a-temp','00000000-0000-0000-0000-0000000000a1','Temporal A')$$, 'A inserta una fila propia');
select throws_ok($$insert into public.locations(id,user_id,name) values ('location-b-denied','00000000-0000-0000-0000-0000000000b2','Denegada')$$, '42501', null, 'A no inserta filas de B');
select is((select count(*) from public.locations where id = 'location-b-denied'), 0::bigint, 'el insert rechazado no persiste');
select lives_ok($$update public.locations set name = 'Temporal A editada' where id = 'location-a-temp'$$, 'A actualiza su fila');
select lives_ok($$update public.locations set name = 'No debe cambiar' where user_id = '00000000-0000-0000-0000-0000000000b2'$$, 'A puede intentar actualizar B sin filas afectadas');
select is((select name from public.locations where id = 'location-b'), null::text, 'A no puede verificar ni modificar B');
select throws_ok($$update public.locations set user_id = '00000000-0000-0000-0000-0000000000b2' where id = 'location-a-temp'$$, '42501', null, 'A no transfiere propiedad a B');
select lives_ok($$delete from public.locations where id = 'location-a-temp'$$, 'A borra su fila no referenciada');
select lives_ok($$delete from public.locations where user_id = '00000000-0000-0000-0000-0000000000b2'$$, 'A puede intentar borrar B sin filas afectadas');
select is((select count(*) from public.locations where id = 'location-b'), 0::bigint, 'A sigue sin ver B después del delete');

select throws_ok($$insert into public.institutions(id,user_id,location_id,name) values ('cross-location','00000000-0000-0000-0000-0000000000a1','location-b','Cruce')$$, '23503', null, 'FK compuesta rechaza localidad de B');
select throws_ok($$insert into public.student_groups(id,user_id,institution_id,subject_id,name) values ('cross-group','00000000-0000-0000-0000-0000000000a1','institution-a','subject-b','Cruce')$$, '23503', null, 'FK compuesta rechaza materia de B');
select throws_ok($$insert into public.base_classes(id,user_id,academic_year_id,group_id,subject_id,institution_id,time_slot_id,day_of_week) values ('cross-base','00000000-0000-0000-0000-0000000000a1','year-a','group-a','subject-b','institution-a','slot-a','monday')$$, '23503', null, 'FK compuesta rechaza clase con materia de B');
select throws_ok($$insert into public.weekly_changes(id,user_id,change_type,week_start,base_class_id,day_of_week,time_slot_id) values ('cross-week','00000000-0000-0000-0000-0000000000a1','move','2026-08-10','base-b','tuesday','slot-a')$$, '23503', null, 'FK compuesta rechaza cambio con clase de B');
select throws_ok($$insert into public.weekly_changes(id,user_id,change_type,week_start,academic_year_id,group_id,subject_id,institution_id,day_of_week,time_slot_id) values ('cross-extra','00000000-0000-0000-0000-0000000000a1','extra','2026-08-10','year-a','group-a','subject-b','institution-a','tuesday','slot-a')$$, '23503', null, 'extra no acepta referencias cruzadas');

select lives_ok($$insert into public.weekly_changes(id,user_id,change_type,week_start,base_class_id,day_of_week,time_slot_id) values ('restore-a-one','00000000-0000-0000-0000-0000000000a1','move','2026-08-10','base-a','wednesday','slot-a')$$, 'A crea cambio de semana 1');
select lives_ok($$insert into public.weekly_changes(id,user_id,change_type,week_start,academic_year_id,group_id,subject_id,institution_id,day_of_week,time_slot_id) values ('restore-a-two','00000000-0000-0000-0000-0000000000a1','extra','2026-08-17','year-a','group-a','subject-a','institution-a','friday','slot-a')$$, 'A crea cambio de semana 2');
select is(public.restore_week('2026-08-10'::date), 1, 'A restaura exactamente sus cambios de semana 1');
select is((select count(*) from public.weekly_changes where week_start = '2026-08-10'), 0::bigint, 'A ya no ve cambios de semana 1');
select is((select count(*) from public.weekly_changes where week_start = '2026-08-17'), 1::bigint, 'A conserva cambios de semana 2');
select is((select count(*) from public.base_classes), 1::bigint, 'restaurar no modifica horario base');
select throws_ok($$select public.restore_week('2026-08-11'::date)$$, null, 'week_start must be monday', 'restore rechaza martes');

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
set local role authenticated;
select is((select count(*) from public.academic_years), 1::bigint, 'B sólo ve sus años');
select is((select count(*) from public.locations), 1::bigint, 'B sólo ve sus localidades');
select is((select count(*) from public.institutions), 1::bigint, 'B sólo ve sus instituciones');
select is((select count(*) from public.subjects), 1::bigint, 'B sólo ve sus materias');
select is((select count(*) from public.student_groups), 1::bigint, 'B sólo ve sus grupos');
select is((select count(*) from public.time_slots), 1::bigint, 'B sólo ve sus franjas');
select is((select count(*) from public.base_classes), 1::bigint, 'B sólo ve sus clases base');
select is((select count(*) from public.weekly_changes), 1::bigint, 'B no ve cambios de A');
select is((select count(*) from public.schedule_grid_settings), 1::bigint, 'B sólo ve su configuración');
select lives_ok($$insert into public.locations(id,user_id,name) values ('location-b-temp','00000000-0000-0000-0000-0000000000b2','Temporal B')$$, 'B inserta una fila propia');
select lives_ok($$update public.locations set name = 'Temporal B editada' where id = 'location-b-temp'$$, 'B actualiza su fila');
select lives_ok($$delete from public.locations where id = 'location-b-temp'$$, 'B borra su fila no referenciada');
select is((select count(*) from public.locations where user_id = '00000000-0000-0000-0000-0000000000a1'), 0::bigint, 'B no ve A');
select is(public.restore_week('2026-07-20'::date), 1, 'B sólo restaura sus cambios');

select * from finish();
rollback;
