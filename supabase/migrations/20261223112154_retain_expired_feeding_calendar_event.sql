set local lock_timeout = '3s';

alter table private.feeding_calendar_links
  add column keep_expired_event boolean not null default true;

create function public.feeding_calendar_retention_preference(
  actor uuid, family uuid, keep_expired boolean default null
)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare preference boolean;
begin
  if not exists (
    select 1 from public.family_members m where m.user_id = actor and m.family_id = family
  ) then return null; end if;

  if keep_expired is null then
    select l.keep_expired_event into preference
    from private.feeding_calendar_links l
    where l.user_id = actor and l.family_id = family and l.state = 'active';
  else
    update private.feeding_calendar_links l
    set keep_expired_event = keep_expired,
        next_sync = case when l.lease is null then least(l.next_sync, now()) else l.next_sync end
    where l.user_id = actor and l.family_id = family and l.state = 'active'
    returning l.keep_expired_event into preference;
  end if;
  return preference;
end;
$$;

create function public.feeding_calendar_retained_babies(link uuid, claim uuid)
returns table (baby_id uuid)
language sql stable security invoker set search_path = '' as $$
  select b.id
  from private.feeding_calendar_links l
  join public.family_members m on m.family_id = l.family_id and m.user_id = l.user_id
  join public.babies b on b.family_id = l.family_id and b.life_stage = 'born' and b.archived_at is null
  where l.id = link and l.lease = claim and l.state = 'active' and l.keep_expired_event;
$$;

revoke all on function public.feeding_calendar_retention_preference(uuid,uuid,boolean),
  public.feeding_calendar_retained_babies(uuid,uuid) from public, anon, authenticated;
grant execute on function public.feeding_calendar_retention_preference(uuid,uuid,boolean),
  public.feeding_calendar_retained_babies(uuid,uuid) to service_role;
