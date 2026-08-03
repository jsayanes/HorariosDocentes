-- Una única proyección pública para esta instalación. El propietario autenticado
-- puede actualizarla; cualquier visitante puede leerla sin acceder a los datos
-- privados de catálogos ni a las tablas de planificación.
create table public.published_schedule (
  id boolean primary key default true check (id),
  owner_id uuid not null references auth.users(id) on delete cascade,
  snapshot jsonb not null,
  active_days text[] not null check (
    cardinality(active_days) > 0
    and active_days <@ array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']
  ),
  updated_at timestamptz not null default now()
);

create trigger published_schedule_updated
before update on public.published_schedule
for each row execute function public.set_updated_at();

alter table public.published_schedule enable row level security;

create policy "published_schedule_public_read"
on public.published_schedule for select
to anon, authenticated
using (true);

create policy "published_schedule_owner_insert"
on public.published_schedule for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy "published_schedule_owner_update"
on public.published_schedule for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

grant select on public.published_schedule to anon, authenticated;
grant insert, update on public.published_schedule to authenticated;
