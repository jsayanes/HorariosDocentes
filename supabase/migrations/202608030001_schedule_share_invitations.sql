-- Accesos de solo lectura al horario publicado. El token crudo sólo viaja en
-- el enlace de invitación; la base conserva exclusivamente su hash SHA-256.
create table public.schedule_share_invitations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  recipient_email text not null check (recipient_email = lower(btrim(recipient_email))),
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz,
  revoked_at timestamptz,
  accepted_at timestamptz,
  recipient_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or expires_at > created_at)
);

create index schedule_share_invitations_owner_active_idx
on public.schedule_share_invitations (owner_id, created_at desc)
where revoked_at is null;

create trigger schedule_share_invitations_updated
before update on public.schedule_share_invitations
for each row execute function public.set_updated_at();

alter table public.schedule_share_invitations enable row level security;

create policy "schedule_share_invitations_owner_select"
on public.schedule_share_invitations for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy "schedule_share_invitations_owner_insert"
on public.schedule_share_invitations for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy "schedule_share_invitations_owner_update"
on public.schedule_share_invitations for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

revoke all on public.schedule_share_invitations from anon;
grant select, insert, update on public.schedule_share_invitations to authenticated;

-- Devuelve la proyección actual sólo si el usuario autenticado es la persona
-- invitada. SECURITY DEFINER evita exponer filas de invitaciones o el horario
-- publicado mediante una política de lectura general.
create or replace function public.read_schedule_share(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  invitation public.schedule_share_invitations%rowtype;
  schedule public.published_schedule%rowtype;
  current_email text;
begin
  if auth.uid() is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if p_token is null or char_length(p_token) < 32 then
    raise exception 'INVALID_INVITATION' using errcode = '22023';
  end if;

  select * into invitation
  from public.schedule_share_invitations
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');

  if not found then
    raise exception 'INVALID_INVITATION' using errcode = '22023';
  end if;

  if invitation.revoked_at is not null
    or (invitation.expires_at is not null and invitation.expires_at <= now()) then
    raise exception 'INACTIVE_INVITATION' using errcode = '42501';
  end if;

  current_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  if current_email = '' or current_email <> invitation.recipient_email then
    raise exception 'INVITATION_EMAIL_MISMATCH' using errcode = '42501';
  end if;

  if invitation.recipient_user_id is not null
    and invitation.recipient_user_id <> auth.uid() then
    raise exception 'INVITATION_ALREADY_ACCEPTED' using errcode = '42501';
  end if;

  update public.schedule_share_invitations
  set recipient_user_id = auth.uid(), accepted_at = coalesce(accepted_at, now())
  where id = invitation.id;

  select * into schedule
  from public.published_schedule
  where owner_id = invitation.owner_id;

  if not found then
    raise exception 'SCHEDULE_NOT_AVAILABLE' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'snapshot', schedule.snapshot,
    'activeDays', schedule.active_days,
    'ownerId', invitation.owner_id,
    'expiresAt', invitation.expires_at
  );
end;
$$;

revoke all on function public.read_schedule_share(text) from public;
grant execute on function public.read_schedule_share(text) to authenticated;
