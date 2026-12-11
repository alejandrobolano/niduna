create table private.offline_care_receipts (
  actor_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  baby_id uuid not null references public.babies(id) on delete cascade,
  kind text not null check (kind in ('feeding', 'diaper', 'note', 'measurement')),
  primary key (actor_id, operation_id)
);
create index offline_care_receipts_baby_idx on private.offline_care_receipts (baby_id);

alter table private.offline_care_receipts enable row level security;
grant select, insert on private.offline_care_receipts to authenticated;
create policy offline_care_receipts_select on private.offline_care_receipts
  for select to authenticated using (actor_id = (select auth.uid()));
create policy offline_care_receipts_insert on private.offline_care_receipts
  for insert to authenticated with check (
    actor_id = (select auth.uid()) and private.can_record_baby_care(baby_id)
  );

create function public.sync_offline_care(
  target_operation_id uuid,
  target_actor_id uuid,
  target_baby_id uuid,
  target_kind text,
  target_occurred_at timestamptz,
  target_payload jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  recorded_id uuid;
begin
  if auth.uid() is distinct from target_actor_id or target_actor_id is null
    or not coalesce(private.can_record_baby_care(target_baby_id), false)
    or not exists (
      select 1 from public.babies
      where id = target_baby_id and life_stage = 'born'
    ) then
    raise exception 'offline_care_not_allowed' using errcode = '42501';
  end if;

  if target_operation_id is null or target_occurred_at is null
    or not isfinite(target_occurred_at) or target_occurred_at > now() + interval '30 seconds'
    or coalesce(jsonb_typeof(target_payload), '') <> 'object' then
    raise exception 'offline_care_invalid' using errcode = '22023';
  end if;

  insert into private.offline_care_receipts (actor_id, operation_id, baby_id, kind)
  values (target_actor_id, target_operation_id, target_baby_id, target_kind)
  on conflict (actor_id, operation_id) do nothing;

  if not found then
    if not exists (
      select 1 from private.offline_care_receipts
      where actor_id = target_actor_id and operation_id = target_operation_id
        and baby_id = target_baby_id and kind = target_kind
    ) then
      raise exception 'offline_care_operation_mismatch' using errcode = '22023';
    end if;
    return null;
  end if;

  case target_kind
    when 'feeding', 'diaper' then
      insert into public.care_events (
        baby_id, event_type, occurred_at, notes, feeding_method,
        amount_milliliters, breast_side, diaper_condition
      ) values (
        target_baby_id, target_kind::public.care_event_type, target_occurred_at,
        nullif(trim(target_payload ->> 'notes'), ''),
        (target_payload ->> 'method')::public.feeding_method,
        (target_payload ->> 'amountMilliliters')::integer,
        (target_payload ->> 'breastSide')::public.breast_side,
        (target_payload ->> 'condition')::public.diaper_condition
      )
      returning id into recorded_id;
    when 'note' then
      insert into public.baby_notes (baby_id, occurred_at, content)
      values (target_baby_id, target_occurred_at, trim(target_payload ->> 'content'))
      returning id into recorded_id;
    when 'measurement' then
      if coalesce(target_payload ->> 'source', '') not in ('home', 'pediatrician', 'hospital', 'other') then
        raise exception 'offline_care_invalid_source' using errcode = '22023';
      end if;
      insert into public.baby_measurements (
        baby_id, measured_at, source, notes, weight_grams, length_millimeters,
        head_circumference_millimeters
      ) values (
        target_baby_id, target_occurred_at, target_payload ->> 'source',
        nullif(trim(target_payload ->> 'notes'), ''),
        (target_payload ->> 'weightGrams')::integer,
        (target_payload ->> 'lengthMillimeters')::integer,
        (target_payload ->> 'headCircumferenceMillimeters')::integer
      )
      returning id into recorded_id;
    else
      raise exception 'offline_care_invalid_kind' using errcode = '22023';
  end case;

  return recorded_id;
end;
$$;

revoke all on function public.sync_offline_care(uuid, uuid, uuid, text, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_offline_care(uuid, uuid, uuid, text, timestamptz, jsonb)
  to authenticated;
