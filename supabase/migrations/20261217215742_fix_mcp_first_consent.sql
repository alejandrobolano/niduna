create or replace function public.issue_mcp_feeding_code(
  target_family_id uuid, target_baby_id uuid, target_provider text,
  hash text, client text, redirect text, pkce text
) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  approved_connection_id uuid;
begin
  select id into approved_connection_id
  from private.mcp_feeding_connections
  where user_id = (select auth.uid()) and family_id = target_family_id
    and baby_id = target_baby_id and provider = target_provider;

  if approved_connection_id is null then
    approved_connection_id := public.create_mcp_feeding_connection(
      target_family_id, target_baby_id, target_provider
    );
  end if;

  -- The code insert policy must see the connection created by the previous statement.
  insert into private.mcp_feeding_oauth_codes (code_hash, connection_id, client_id, redirect_uri, challenge)
  values (hash, approved_connection_id, client, redirect, pkce);
end;
$$;
