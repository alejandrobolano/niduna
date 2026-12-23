set local lock_timeout = '3s';

alter table private.feeding_calendar_oauth
  add column deployment_environment text not null default 'development'
    check (deployment_environment in ('development', 'production'));
alter table private.feeding_calendar_links
  add column deployment_environment text not null default 'development'
    check (deployment_environment in ('development', 'production')),
  drop constraint feeding_calendar_links_user_id_family_id_key,
  add constraint feeding_calendar_links_environment_owner_key unique (deployment_environment, user_id, family_id);

create function public.feeding_calendar_connection(target_environment text, actor uuid, family uuid, action text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  if not exists (select 1 from public.family_members m where m.user_id = actor and m.family_id = family) then
    return null;
  end if;
  if action = 'sync' then
    update private.feeding_calendar_links l
    set next_sync = case when l.lease is null then least(l.next_sync, now()) else l.next_sync end
    where l.deployment_environment = target_environment and l.user_id = actor and l.family_id = family and l.state = 'active'
    returning jsonb_build_object('status', l.state, 'syncRequestedAt', now()) into result;
    if result is not null then return result; end if;
  end if;
  if action = 'begin' then
    if exists (select 1 from private.feeding_calendar_links l where l.deployment_environment = target_environment and l.user_id = actor and l.family_id = family and l.state <> 'reconnect') then return null; end if;
    delete from private.feeding_calendar_oauth where expires_at <= now();
    insert into private.feeding_calendar_oauth (deployment_environment, user_id, family_id) values (target_environment, actor, family)
      returning jsonb_build_object('state', state) into result;
    return result;
  end if;
  if action = 'disconnect' then
    update private.feeding_calendar_links set state = 'disconnecting',
      next_sync = case when lease is null then now() else next_sync end
    where deployment_environment = target_environment and user_id = actor and family_id = family;
    delete from private.feeding_calendar_oauth where deployment_environment = target_environment and user_id = actor and family_id = family;
  end if;
  select jsonb_build_object('status', l.state, 'syncedAt', l.synced_at)
    into result from private.feeding_calendar_links l where l.deployment_environment = target_environment and l.user_id = actor and l.family_id = family;
  return coalesce(result, '{"status":"unlinked"}'::jsonb);
end;
$$;

revoke all on function public.feeding_calendar_connection(text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.feeding_calendar_connection(text,uuid,uuid,text) to service_role;

create or replace function public.feeding_calendar_connection(actor uuid, family uuid, action text)
returns jsonb language sql security invoker set search_path = '' as $$
  select public.feeding_calendar_connection('development', actor, family, action);
$$;

create function public.feeding_calendar_consume(target_environment text, oauth_state uuid, actor uuid)
returns table (user_id uuid, family_id uuid)
language sql security invoker set search_path = '' as $$
  delete from private.feeding_calendar_oauth o where o.deployment_environment = target_environment and o.state = oauth_state and o.user_id = actor and o.expires_at > now()
  returning o.user_id, o.family_id;
$$;

revoke all on function public.feeding_calendar_consume(text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.feeding_calendar_consume(text,uuid,uuid) to service_role;

create or replace function public.feeding_calendar_consume(oauth_state uuid, actor uuid)
returns table (user_id uuid, family_id uuid) language sql security invoker set search_path = '' as $$
  select * from public.feeding_calendar_consume('development', oauth_state, actor);
$$;

create function public.feeding_calendar_save(target_environment text, actor uuid, family uuid, refresh_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare existing private.feeding_calendar_links%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_environment || ':' || actor::text || ':' || family::text, 0));
  if not exists (select 1 from public.family_members m where m.user_id = actor and m.family_id = family) then
    return false;
  end if;
  select * into existing from private.feeding_calendar_links l where l.deployment_environment = target_environment and l.user_id = actor and l.family_id = family for update;
  if found then
    if existing.state <> 'reconnect' or existing.lease is not null then return false; end if;
    perform vault.update_secret(existing.secret_id, refresh_token);
    update private.feeding_calendar_links set state = 'active', next_sync = now() where id = existing.id;
  else
    insert into private.feeding_calendar_links (deployment_environment, user_id, family_id, secret_id)
      values (target_environment, actor, family, vault.create_secret(refresh_token));
  end if;
  return true;
end;
$$;

revoke all on function public.feeding_calendar_save(text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.feeding_calendar_save(text,uuid,uuid,text) to service_role;

create or replace function public.feeding_calendar_save(actor uuid, family uuid, refresh_token text)
returns boolean language sql security invoker set search_path = '' as $$
  select public.feeding_calendar_save('development', actor, family, refresh_token);
$$;

create function public.feeding_calendar_claim(target_environment text)
returns table (link_id uuid, lease_id uuid, calendar_id text, refresh_token text, cleanup boolean)
language sql security definer set search_path = '' as $$
  with picked as (
    select l.id from private.feeding_calendar_links l
    where l.deployment_environment = target_environment and (l.state <> 'reconnect' or not exists (
      select 1 from public.family_members m where m.family_id = l.family_id and m.user_id = l.user_id
    )) and l.next_sync <= now()
    order by l.next_sync, l.id limit 5 for update skip locked
  ), claimed as (
    update private.feeding_calendar_links l set lease = gen_random_uuid(), next_sync = now() + interval '10 minutes'
    from picked where l.id = picked.id returning l.*
  )
  select l.id, l.lease, l.calendar_id, s.decrypted_secret,
    l.state = 'disconnecting' or not exists (
      select 1 from public.family_members m where m.family_id = l.family_id and m.user_id = l.user_id
    )
  from claimed l join vault.decrypted_secrets s on s.id = l.secret_id;
$$;

revoke all on function public.feeding_calendar_claim(text) from public, anon, authenticated;
grant execute on function public.feeding_calendar_claim(text) to service_role;

create or replace function public.feeding_calendar_claim()
returns table (link_id uuid, lease_id uuid, calendar_id text, refresh_token text, cleanup boolean) language sql security invoker set search_path = '' as $$
  select * from public.feeding_calendar_claim('development');
$$;

create function public.feeding_calendar_retention_preference(target_environment text, actor uuid, family uuid, keep_expired boolean default null)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare preference boolean;
begin
  if not exists (
    select 1 from public.family_members m where m.user_id = actor and m.family_id = family
  ) then return null; end if;

  if keep_expired is null then
    select l.keep_expired_event into preference
    from private.feeding_calendar_links l
    where l.deployment_environment = target_environment and l.user_id = actor and l.family_id = family and l.state = 'active';
  else
    update private.feeding_calendar_links l
    set keep_expired_event = keep_expired,
        next_sync = case when l.lease is null then least(l.next_sync, now()) else l.next_sync end
    where l.deployment_environment = target_environment and l.user_id = actor and l.family_id = family and l.state = 'active'
    returning l.keep_expired_event into preference;
  end if;
  return preference;
end;
$$;

revoke all on function public.feeding_calendar_retention_preference(text,uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.feeding_calendar_retention_preference(text,uuid,uuid,boolean) to service_role;

create or replace function public.feeding_calendar_retention_preference(actor uuid, family uuid, keep_expired boolean default null)
returns boolean language sql security invoker set search_path = '' as $$
  select public.feeding_calendar_retention_preference('development', actor, family, keep_expired);
$$;
