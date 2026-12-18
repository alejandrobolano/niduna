create table private.mcp_feeding_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  family_id uuid not null,
  baby_id uuid not null,
  provider text not null check (provider in ('chatgpt', 'muse')),
  created_at timestamptz not null default now(),
  unique (user_id, family_id, baby_id, provider),
  foreign key (family_id, user_id)
    references public.family_members (family_id, user_id) on delete cascade,
  foreign key (family_id, baby_id)
    references public.babies (family_id, id) on delete cascade
);

create index mcp_feeding_connections_baby_idx
  on private.mcp_feeding_connections (family_id, baby_id);

alter table private.mcp_feeding_connections enable row level security;
revoke all on private.mcp_feeding_connections from public, anon, authenticated;
grant select, delete on private.mcp_feeding_connections to authenticated;
grant insert (user_id, family_id, baby_id, provider)
  on private.mcp_feeding_connections to authenticated;

create policy mcp_feeding_connections_read_own
on private.mcp_feeding_connections for select to authenticated
using (user_id = (select auth.uid()));

create policy mcp_feeding_connections_create_own
on private.mcp_feeding_connections for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.babies as baby
    where baby.id = mcp_feeding_connections.baby_id
      and baby.family_id = mcp_feeding_connections.family_id
      and baby.archived_at is null and baby.life_stage = 'born'
  )
);

create policy mcp_feeding_connections_delete_own
on private.mcp_feeding_connections for delete to authenticated
using (user_id = (select auth.uid()));

create function public.create_mcp_feeding_connection(
  target_family_id uuid,
  target_baby_id uuid,
  target_provider text
) returns uuid
language sql
security invoker
set search_path = ''
as $$
  insert into private.mcp_feeding_connections (user_id, family_id, baby_id, provider)
  values ((select auth.uid()), target_family_id, target_baby_id, target_provider)
  returning id;
$$;

create function public.revoke_mcp_feeding_connection(target_connection_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from private.mcp_feeding_connections
  where id = target_connection_id and user_id = (select auth.uid());
$$;

create function public.get_mcp_latest_feeding(target_connection_id uuid, target_provider text)
returns table (status text, occurred_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select case when latest.occurred_at is null then 'empty' else 'found' end, latest.occurred_at
  from private.mcp_feeding_connections as connection
  join public.family_members as member
    on member.family_id = connection.family_id and member.user_id = connection.user_id
  join public.babies as baby
    on baby.id = connection.baby_id and baby.family_id = connection.family_id
    and baby.archived_at is null and baby.life_stage = 'born'
  left join lateral (
    select care.occurred_at
    from public.care_events as care
    where care.baby_id = baby.id and care.event_type = 'feeding'
      and care.deleted_at is null and care.occurred_at <= now()
    order by care.occurred_at desc
    limit 1
  ) as latest on true
  where connection.id = target_connection_id
    and connection.provider = target_provider
    and connection.user_id = (select auth.uid());
$$;

revoke all on function public.create_mcp_feeding_connection(uuid, uuid, text),
  public.revoke_mcp_feeding_connection(uuid), public.get_mcp_latest_feeding(uuid, text)
  from public, anon, authenticated;
grant execute on function public.create_mcp_feeding_connection(uuid, uuid, text),
  public.revoke_mcp_feeding_connection(uuid), public.get_mcp_latest_feeding(uuid, text)
  to authenticated;

create table private.mcp_feeding_oauth_codes (
  code_hash text primary key,
  connection_id uuid not null references private.mcp_feeding_connections(id) on delete cascade,
  client_id text not null,
  redirect_uri text not null,
  challenge text not null,
  expires_at timestamptz not null default (now() + interval '5 minutes')
);
create index on private.mcp_feeding_oauth_codes (connection_id);

create table private.mcp_feeding_oauth_tokens (
  token_hash text primary key,
  connection_id uuid not null references private.mcp_feeding_connections(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '1 hour')
);
create index on private.mcp_feeding_oauth_tokens (connection_id);

create table private.mcp_feeding_pilot_users (
  user_id uuid not null,
  family_id uuid not null,
  baby_id uuid not null,
  primary key (user_id, family_id, baby_id),
  foreign key (family_id, user_id)
    references public.family_members (family_id, user_id) on delete cascade,
  foreign key (family_id, baby_id)
    references public.babies (family_id, id) on delete cascade
);
create index on private.mcp_feeding_pilot_users (family_id, baby_id);
alter table private.mcp_feeding_pilot_users enable row level security;
revoke all on private.mcp_feeding_pilot_users from public, anon, authenticated;
grant select on private.mcp_feeding_pilot_users to authenticated, service_role;
create policy mcp_feeding_pilot_users_read_own on private.mcp_feeding_pilot_users
for select to authenticated using (user_id = (select auth.uid()));

alter table private.mcp_feeding_oauth_codes enable row level security;
alter table private.mcp_feeding_oauth_tokens enable row level security;
revoke all on private.mcp_feeding_oauth_codes, private.mcp_feeding_oauth_tokens
  from public, anon, authenticated;
grant select, delete on private.mcp_feeding_oauth_codes to service_role;
grant insert, select, delete on private.mcp_feeding_oauth_tokens to service_role;
grant select on private.mcp_feeding_connections to service_role;
grant usage on schema private to service_role;
grant select on public.family_members, public.babies, public.care_events to service_role;
grant insert (code_hash, connection_id, client_id, redirect_uri, challenge)
  on private.mcp_feeding_oauth_codes to authenticated;
create policy mcp_feeding_codes_insert_own
on private.mcp_feeding_oauth_codes for insert to authenticated
with check (exists (
  select 1 from private.mcp_feeding_connections as connection
  join private.mcp_feeding_pilot_users as pilot
    on pilot.user_id = connection.user_id and pilot.family_id = connection.family_id
    and pilot.baby_id = connection.baby_id
  where connection.id = connection_id and connection.user_id = (select auth.uid())
));

create function public.issue_mcp_feeding_code(
  target_family_id uuid, target_baby_id uuid, target_provider text,
  hash text, client text, redirect text, pkce text
) returns void
language sql security invoker set search_path = ''
as $$
  insert into private.mcp_feeding_oauth_codes (code_hash, connection_id, client_id, redirect_uri, challenge)
  values (hash, coalesce(
    (select id from private.mcp_feeding_connections
      where user_id = (select auth.uid()) and family_id = target_family_id
        and baby_id = target_baby_id and provider = target_provider),
    public.create_mcp_feeding_connection(target_family_id, target_baby_id, target_provider)
  ), client, redirect, pkce);
$$;

create function public.exchange_mcp_feeding_code(
  code_digest text, client text, redirect text, pkce text, token_digest text
) returns boolean
language sql security invoker set search_path = ''
as $$
  with consumed as (
    delete from private.mcp_feeding_oauth_codes
    where code_hash = code_digest and client_id = client and redirect_uri = redirect
      and challenge = pkce and expires_at > now()
    returning connection_id
  ), issued as (
    insert into private.mcp_feeding_oauth_tokens (token_hash, connection_id)
    select token_digest, connection_id from consumed
    returning token_hash
  )
  select exists (select 1 from issued);
$$;

create function public.read_mcp_feeding_token(token_digest text)
returns table (status text, occurred_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select case when latest.occurred_at is null then 'empty' else 'found' end, latest.occurred_at
  from private.mcp_feeding_oauth_tokens as token
  join private.mcp_feeding_connections as connection on connection.id = token.connection_id
  join private.mcp_feeding_pilot_users as pilot on pilot.user_id = connection.user_id
    and pilot.family_id = connection.family_id and pilot.baby_id = connection.baby_id
  join public.family_members as member
    on member.family_id = connection.family_id and member.user_id = connection.user_id
  join public.babies as baby on baby.id = connection.baby_id and baby.family_id = connection.family_id
    and baby.archived_at is null and baby.life_stage = 'born'
  left join lateral (
    select care.occurred_at
    from public.care_events as care
    where care.baby_id = baby.id and care.event_type = 'feeding'
      and care.deleted_at is null and care.occurred_at <= now()
    order by care.occurred_at desc
    limit 1
  ) as latest on true
  where token.token_hash = token_digest and token.expires_at > now();
$$;

create function public.list_mcp_feeding_connections(target_baby_id uuid)
returns table (id uuid, provider text)
language sql stable security invoker set search_path = ''
as $$
  select connection.id, connection.provider from private.mcp_feeding_connections as connection
  where connection.baby_id = target_baby_id and connection.user_id = (select auth.uid());
$$;

revoke all on function public.issue_mcp_feeding_code(uuid, uuid, text, text, text, text, text),
  public.exchange_mcp_feeding_code(text, text, text, text, text), public.read_mcp_feeding_token(text),
  public.list_mcp_feeding_connections(uuid) from public, anon, authenticated, service_role;
grant execute on function public.issue_mcp_feeding_code(uuid, uuid, text, text, text, text, text),
  public.list_mcp_feeding_connections(uuid) to authenticated;
grant execute on function public.exchange_mcp_feeding_code(text, text, text, text, text),
  public.read_mcp_feeding_token(text) to service_role;
