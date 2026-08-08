-- Cada invitación indica expresamente qué vista de solo lectura comparte.
-- El horario base usa el mismo snapshot publicado, pero sin cambios semanales.
alter table public.schedule_share_invitations
  add column schedule_type text not null default 'planned'
  check (schedule_type in ('planned', 'base'));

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
  shared_snapshot jsonb;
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

  shared_snapshot := case invitation.schedule_type
    when 'base' then jsonb_set(schedule.snapshot, '{weeklyChanges}', '[]'::jsonb, true)
    else schedule.snapshot
  end;

  return jsonb_build_object(
    'snapshot', shared_snapshot,
    'activeDays', schedule.active_days,
    'scheduleType', invitation.schedule_type,
    'ownerId', invitation.owner_id,
    'expiresAt', invitation.expires_at
  );
end;
$$;
