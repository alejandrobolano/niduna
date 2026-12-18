set local lock_timeout = '3s';

alter table private.mcp_feeding_oauth_codes add column care_history boolean not null default false;
alter table private.mcp_feeding_oauth_tokens add column care_history boolean not null default false;

create function public.issue_mcp_care_history_code(
  actor_id uuid, target_family_id uuid, target_baby_id uuid, target_provider text,
  hash text, client text, redirect text, pkce text
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  approved_connection_id uuid;
begin
  insert into private.mcp_feeding_connections as connection (user_id, family_id, baby_id, provider)
  select member.user_id, member.family_id, baby.id, target_provider
  from public.family_members as member
  join public.babies as baby on baby.family_id = member.family_id
  where member.user_id = actor_id and member.family_id = target_family_id
    and baby.id = target_baby_id and baby.life_stage = 'born' and baby.archived_at is null
  on conflict (user_id, family_id, baby_id, provider) do update set provider = excluded.provider
  returning connection.id into approved_connection_id;

  if approved_connection_id is null then return false; end if;

  insert into private.mcp_feeding_oauth_codes (code_hash, connection_id, client_id, redirect_uri, challenge, care_history)
  values (hash, approved_connection_id, client, redirect, pkce, true);
  return true;
end;
$$;

create function public.exchange_mcp_care_history_code(
  code_digest text, client text, redirect text, pkce text, token_digest text
) returns boolean
language sql security invoker set search_path = ''
as $$
  with consumed as (
    delete from private.mcp_feeding_oauth_codes
    where code_hash = code_digest and client_id = client and redirect_uri = redirect
      and challenge = pkce and expires_at > now() and care_history
    returning connection_id
  ), issued as (
    insert into private.mcp_feeding_oauth_tokens (token_hash, connection_id, care_history)
    select token_digest, connection_id, true from consumed
    returning 1
  )
  select exists (select 1 from issued);
$$;

create function public.read_mcp_care_history_token(
  token_digest text, request_kind text, from_time timestamptz, to_time timestamptz
) returns table (items jsonb)
language sql stable security invoker set search_path = ''
as $$
  select case when request_kind = 'feeding_rhythm' then coalesce(rhythm.items, '[]'::jsonb)
    else coalesce(history.items, '[]'::jsonb) end
  from private.mcp_feeding_oauth_tokens as token
  join private.mcp_feeding_connections as connection on connection.id = token.connection_id
  join public.family_members as member on member.family_id = connection.family_id and member.user_id = connection.user_id
  join public.babies as baby on baby.family_id = connection.family_id and baby.id = connection.baby_id
    and baby.life_stage = 'born' and baby.archived_at is null
  left join lateral (
    select jsonb_agg(jsonb_strip_nulls(to_jsonb(entry) - 'row_id') order by entry.occurred_at desc, entry.row_id desc) as items
    from (
      select care.id as row_id, care.event_type, care.occurred_at,
        case when care.event_type = 'sleep' then care.ended_at end as ended_at,
        case when care.event_type = 'feeding' then care.amount_milliliters end as amount_milliliters
      from public.care_events as care
      where care.baby_id = baby.id and care.deleted_at is null and care.occurred_at <= now()
        and (
          (request_kind = 'feeding' and care.event_type = 'feeding')
          or (request_kind = 'history' and care.event_type in ('feeding', 'diaper', 'sleep')
            and care.occurred_at >= from_time and care.occurred_at < to_time)
        )
      order by care.occurred_at desc, care.id desc
      limit case when request_kind = 'feeding' then 1 else 51 end
    ) as entry
  ) as history on request_kind in ('feeding', 'history')
  left join lateral (
    select jsonb_build_array(jsonb_build_object(
      'feeding_count', count(*),
      'latest_feeding_at', max(care.occurred_at),
      'average_interval_minutes', round(
        extract(epoch from (max(care.occurred_at) - min(care.occurred_at)))
        / (60 * nullif(count(*) - 1, 0))
      )
    )) as items
    from public.care_events as care
    where request_kind = 'feeding_rhythm' and care.baby_id = baby.id
      and care.event_type = 'feeding' and care.deleted_at is null
      and care.occurred_at >= now() - interval '24 hours' and care.occurred_at < now()
  ) as rhythm on request_kind = 'feeding_rhythm'
  where token.token_hash = token_digest and token.expires_at > now() and token.care_history
    and (request_kind in ('check', 'feeding', 'feeding_rhythm')
      or (request_kind = 'history' and from_time < to_time and to_time - from_time <= interval '31 days'));
$$;

grant insert (user_id, family_id, baby_id, provider), update (provider)
  on private.mcp_feeding_connections to service_role;
grant insert (code_hash, connection_id, client_id, redirect_uri, challenge, care_history)
  on private.mcp_feeding_oauth_codes to service_role;
revoke all on function public.issue_mcp_care_history_code(uuid, uuid, uuid, text, text, text, text, text),
  public.exchange_mcp_care_history_code(text, text, text, text, text),
  public.read_mcp_care_history_token(text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.issue_mcp_care_history_code(uuid, uuid, uuid, text, text, text, text, text),
  public.exchange_mcp_care_history_code(text, text, text, text, text),
  public.read_mcp_care_history_token(text, text, timestamptz, timestamptz) to service_role;

create or replace function public.get_mcp_feeding_connection_status(target_baby_id uuid)
returns table (id uuid, provider text, status text)
language sql stable security invoker set search_path = ''
as $$
  select connection.id, connection.provider,
    case
      when baby.id is null then 'inactive'
      when exists (
        select 1 from private.mcp_feeding_oauth_tokens as token
        where token.connection_id = connection.id and token.expires_at > now()
          and (token.care_history or pilot.user_id is not null)
      ) then 'connected'
      when exists (
        select 1 from private.mcp_feeding_oauth_codes as code
        where code.connection_id = connection.id and code.expires_at > now()
          and (code.care_history or pilot.user_id is not null)
      ) then 'pending'
      else 'inactive'
    end
  from private.mcp_feeding_connections as connection
  left join private.mcp_feeding_pilot_users as pilot
    on pilot.user_id = connection.user_id and pilot.family_id = connection.family_id
    and pilot.baby_id = connection.baby_id
  left join public.babies as baby on baby.id = connection.baby_id
    and baby.family_id = connection.family_id and baby.archived_at is null and baby.life_stage = 'born'
  where connection.baby_id = target_baby_id and connection.user_id = (select auth.uid());
$$;

grant select (care_history) on private.mcp_feeding_oauth_codes,
  private.mcp_feeding_oauth_tokens to authenticated;

create or replace function public.read_mcp_feeding_token(token_digest text)
returns table (status text, occurred_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select case when latest.occurred_at is null then 'empty' else 'found' end, latest.occurred_at
  from private.mcp_feeding_oauth_tokens as token
  join private.mcp_feeding_connections as connection on connection.id = token.connection_id
  join private.mcp_feeding_pilot_users as pilot on pilot.user_id = connection.user_id
    and pilot.family_id = connection.family_id and pilot.baby_id = connection.baby_id
  join public.family_members as member on member.family_id = connection.family_id and member.user_id = connection.user_id
  join public.babies as baby on baby.id = connection.baby_id and baby.family_id = connection.family_id
    and baby.archived_at is null and baby.life_stage = 'born'
  left join lateral (
    select care.occurred_at from public.care_events as care
    where care.baby_id = baby.id and care.event_type = 'feeding'
      and care.deleted_at is null and care.occurred_at <= now()
    order by care.occurred_at desc limit 1
  ) as latest on true
  where token.token_hash = token_digest and token.expires_at > now() and not token.care_history;
$$;
