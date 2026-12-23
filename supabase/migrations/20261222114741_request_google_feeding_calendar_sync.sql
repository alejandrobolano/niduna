set local lock_timeout = '3s';

create or replace function public.feeding_calendar_connection(actor uuid, family uuid, action text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  if not exists (select 1 from public.family_members m where m.user_id = actor and m.family_id = family) then
    return null;
  end if;
  if action = 'sync' then
    update private.feeding_calendar_links l
    set next_sync = case when l.lease is null then least(l.next_sync, now()) else l.next_sync end
    where l.user_id = actor and l.family_id = family and l.state = 'active'
    returning jsonb_build_object('status', l.state, 'syncRequestedAt', now()) into result;
    if result is not null then return result; end if;
  end if;
  if action = 'begin' then
    if exists (select 1 from private.feeding_calendar_links l where l.user_id = actor and l.family_id = family and l.state <> 'reconnect') then return null; end if;
    delete from private.feeding_calendar_oauth where expires_at <= now();
    insert into private.feeding_calendar_oauth (user_id, family_id) values (actor, family)
      returning jsonb_build_object('state', state) into result;
    return result;
  end if;
  if action = 'disconnect' then
    update private.feeding_calendar_links set state = 'disconnecting',
      next_sync = case when lease is null then now() else next_sync end
    where user_id = actor and family_id = family;
    delete from private.feeding_calendar_oauth where user_id = actor and family_id = family;
  end if;
  select jsonb_build_object('status', l.state, 'syncedAt', l.synced_at)
    into result from private.feeding_calendar_links l where l.user_id = actor and l.family_id = family;
  return coalesce(result, '{"status":"unlinked"}'::jsonb);
end;
$$;
