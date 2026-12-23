set local lock_timeout = '3s';

create table private.feeding_calendar_oauth (
  state uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  family_id uuid not null,
  expires_at timestamptz not null default now() + interval '10 minutes',
  foreign key (family_id, user_id) references public.family_members(family_id, user_id) on delete cascade
);

create table private.feeding_calendar_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  family_id uuid not null,
  secret_id uuid not null,
  calendar_id text,
  state text not null default 'active' check (state in ('active', 'disconnecting', 'reconnect')),
  next_sync timestamptz not null default now(),
  lease uuid,
  synced_at timestamptz,
  unique (user_id, family_id)
);
create index feeding_calendar_links_due on private.feeding_calendar_links (next_sync) where state <> 'reconnect';

create table private.feeding_calendar_events (
  link_id uuid not null references private.feeding_calendar_links(id) on delete cascade,
  baby_id uuid not null,
  event_id uuid not null default gen_random_uuid(),
  payload jsonb,
  primary key (link_id, baby_id)
);
alter table private.feeding_calendar_oauth enable row level security;
alter table private.feeding_calendar_links enable row level security;
alter table private.feeding_calendar_events enable row level security;
revoke all on private.feeding_calendar_oauth, private.feeding_calendar_links, private.feeding_calendar_events
  from public, anon, authenticated;
grant usage on schema private to service_role;
grant all on private.feeding_calendar_oauth, private.feeding_calendar_links, private.feeding_calendar_events to service_role;

create function public.feeding_calendar_connection(actor uuid, family uuid, action text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  if not exists (select 1 from public.family_members m where m.user_id = actor and m.family_id = family) then
    return null;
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

create function public.feeding_calendar_consume(oauth_state uuid, actor uuid)
returns table (user_id uuid, family_id uuid)
language sql security invoker set search_path = '' as $$
  delete from private.feeding_calendar_oauth o where o.state = oauth_state and o.user_id = actor and o.expires_at > now()
  returning o.user_id, o.family_id;
$$;

-- Vault encrypts refresh tokens. Only the server can invoke this function.
create function public.feeding_calendar_save(actor uuid, family uuid, refresh_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare existing private.feeding_calendar_links%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || ':' || family::text, 0));
  if not exists (select 1 from public.family_members m where m.user_id = actor and m.family_id = family) then
    return false;
  end if;
  select * into existing from private.feeding_calendar_links l where l.user_id = actor and l.family_id = family for update;
  if found then
    if existing.state <> 'reconnect' or existing.lease is not null then return false; end if;
    perform vault.update_secret(existing.secret_id, refresh_token);
    update private.feeding_calendar_links set state = 'active', next_sync = now() where id = existing.id;
  else
    insert into private.feeding_calendar_links (user_id, family_id, secret_id)
      values (actor, family, vault.create_secret(refresh_token));
  end if;
  return true;
end;
$$;

-- A lease outlives the function's execution window; overlapping cron ticks cannot sync the same link.
create function public.feeding_calendar_claim()
returns table (link_id uuid, lease_id uuid, calendar_id text, refresh_token text, cleanup boolean)
language sql security definer set search_path = '' as $$
  with picked as (
    select l.id from private.feeding_calendar_links l
    where (l.state <> 'reconnect' or not exists (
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

create function public.feeding_calendar_snapshot(link uuid, claim uuid)
returns table (baby_id uuid, label text, last_feeding timestamptz, feeding_count int, average_interval int)
language sql stable security invoker set search_path = '' as $$
  select b.id, b.name, feed.latest, feed.total, feed.interval_minutes
  from private.feeding_calendar_links l
  join public.family_members m on m.family_id = l.family_id and m.user_id = l.user_id
  join public.babies b on b.family_id = l.family_id and b.life_stage = 'born' and b.archived_at is null
  cross join lateral (
    select max(c.occurred_at) latest, count(*)::int total,
      round(extract(epoch from (max(c.occurred_at) - min(c.occurred_at))) / (60 * nullif(count(*) - 1, 0)))::int interval_minutes
    from public.care_events c where c.baby_id = b.id and c.event_type = 'feeding' and c.deleted_at is null
      and c.occurred_at >= now() - interval '24 hours' and c.occurred_at < now()
  ) feed
  where l.id = link and l.lease = claim and l.state = 'active';
$$;

create function public.feeding_calendar_maintain(link uuid, claim uuid, action text, remote_calendar text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare current_link private.feeding_calendar_links%rowtype;
begin
  select * into current_link from private.feeding_calendar_links l where l.id = link and l.lease = claim for update;
  if not found then return false; end if;
  if action = 'calendar' then
    update private.feeding_calendar_links set calendar_id = remote_calendar where id = link;
  elsif action = 'forget' then
    if current_link.state <> 'disconnecting' and exists (
      select 1 from public.family_members m where m.family_id = current_link.family_id and m.user_id = current_link.user_id
    ) then return false; end if;
    delete from private.feeding_calendar_links where id = link;
    delete from vault.secrets where id = current_link.secret_id;
  elsif action in ('success', 'retry', 'reconnect') then
    update private.feeding_calendar_links set lease = null,
      state = case when current_link.state = 'disconnecting' then 'disconnecting'
        when action = 'reconnect' then 'reconnect' else state end,
      synced_at = case when action = 'success' then now() else synced_at end,
      next_sync = now() + case when current_link.state = 'disconnecting' and action = 'success' then interval '0 seconds'
        when action = 'success' then interval '30 seconds' else interval '5 minutes' end
    where id = link;
  else return false;
  end if;
  return true;
end;
$$;

create function public.feeding_calendar_event_rows(link uuid, claim uuid, baby uuid default null,
  action text default 'list', event_payload jsonb default null)
returns setof private.feeding_calendar_events
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from private.feeding_calendar_links l where l.id = link and l.lease = claim) then return; end if;
  if action = 'reserve' then
    insert into private.feeding_calendar_events (link_id, baby_id) values (link, baby) on conflict do nothing;
  elsif action = 'confirm' then
    update private.feeding_calendar_events e set payload = event_payload where e.link_id = link and e.baby_id = baby;
  elsif action = 'remove' then
    delete from private.feeding_calendar_events e where e.link_id = link and e.baby_id = baby;
  end if;
  return query select e.* from private.feeding_calendar_events e where e.link_id = link and (baby is null or e.baby_id = baby);
end;
$$;

grant select on public.family_members, public.babies, public.care_events to service_role;
revoke all on function public.feeding_calendar_connection(uuid,uuid,text), public.feeding_calendar_consume(uuid,uuid),
  public.feeding_calendar_save(uuid,uuid,text), public.feeding_calendar_claim(),
  public.feeding_calendar_snapshot(uuid,uuid), public.feeding_calendar_maintain(uuid,uuid,text,text),
  public.feeding_calendar_event_rows(uuid,uuid,uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.feeding_calendar_connection(uuid,uuid,text), public.feeding_calendar_consume(uuid,uuid),
  public.feeding_calendar_save(uuid,uuid,text), public.feeding_calendar_claim(),
  public.feeding_calendar_snapshot(uuid,uuid), public.feeding_calendar_maintain(uuid,uuid,text,text),
  public.feeding_calendar_event_rows(uuid,uuid,uuid,text,jsonb) to service_role;

-- The job remains idle until a Vault worker secret and a connection exist.
select cron.schedule('niduna-feeding-calendar-sync', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
      || '/functions/v1/google-feeding-calendar?worker=1',
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-Niduna-Worker',
      (select decrypted_secret from vault.decrypted_secrets where name = 'feeding_calendar_worker')),
    body := '{}'::jsonb, timeout_milliseconds := 55000)
  where exists (select 1 from vault.decrypted_secrets where name = 'feeding_calendar_worker')
    and exists (select 1 from private.feeding_calendar_links l where l.next_sync <= now()
      and (l.state <> 'reconnect' or not exists (select 1 from public.family_members m where m.family_id = l.family_id and m.user_id = l.user_id)));
$job$);
