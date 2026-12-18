grant select (connection_id, expires_at) on private.mcp_feeding_oauth_codes,
  private.mcp_feeding_oauth_tokens to authenticated;

create policy mcp_feeding_codes_status_own
on private.mcp_feeding_oauth_codes for select to authenticated
using (exists (
  select 1 from private.mcp_feeding_connections as connection
  where connection.id = connection_id and connection.user_id = (select auth.uid())
));

create policy mcp_feeding_tokens_status_own
on private.mcp_feeding_oauth_tokens for select to authenticated
using (exists (
  select 1 from private.mcp_feeding_connections as connection
  where connection.id = connection_id and connection.user_id = (select auth.uid())
));

create function public.get_mcp_feeding_connection_status(target_baby_id uuid)
returns table (id uuid, provider text, status text)
language sql stable security invoker set search_path = ''
as $$
  select connection.id, connection.provider,
    case
      when pilot.user_id is null or baby.id is null then 'inactive'
      when exists (
        select 1 from private.mcp_feeding_oauth_tokens as token
        where token.connection_id = connection.id and token.expires_at > now()
      ) then 'connected'
      when exists (
        select 1 from private.mcp_feeding_oauth_codes as code
        where code.connection_id = connection.id and code.expires_at > now()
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

revoke all on function public.get_mcp_feeding_connection_status(uuid) from public, anon, authenticated;
grant execute on function public.get_mcp_feeding_connection_status(uuid) to authenticated;
