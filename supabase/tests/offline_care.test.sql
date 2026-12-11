begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

insert into auth.users (id) values
  ('78000000-0000-4000-8000-000000000001'),
  ('78000000-0000-4000-8000-000000000002');
insert into public.families (id, name, created_by)
values ('78000000-0000-4000-8000-000000000003', 'Offline test', '78000000-0000-4000-8000-000000000001');
insert into public.family_members (family_id, user_id, role, relationship, created_by)
values
  ('78000000-0000-4000-8000-000000000003', '78000000-0000-4000-8000-000000000001', 'owner', 'parent', '78000000-0000-4000-8000-000000000001'),
  ('78000000-0000-4000-8000-000000000003', '78000000-0000-4000-8000-000000000002', 'viewer', 'other', '78000000-0000-4000-8000-000000000001');
insert into public.babies (id, family_id, life_stage, name, birth_date, created_by)
values ('78000000-0000-4000-8000-000000000004', '78000000-0000-4000-8000-000000000003', 'born',
  'Offline test', current_date - 30, '78000000-0000-4000-8000-000000000001');

set local role authenticated;
set local request.jwt.claim.sub = '78000000-0000-4000-8000-000000000001';

select ok(public.sync_offline_care(
  '78000000-0000-4000-8000-000000000005', auth.uid(), '78000000-0000-4000-8000-000000000004',
  'note', now() - interval '1 day', '{"content":"Offline test"}'
) is not null, 'the first call inserts a care note');

select ok(public.sync_offline_care(
  '78000000-0000-4000-8000-000000000005', auth.uid(), '78000000-0000-4000-8000-000000000004',
  'note', now() - interval '1 day', '{"content":"Offline test"}'
) is null, 'an ambiguous retry does not insert again');

select is((select count(*) from public.baby_notes where baby_id = '78000000-0000-4000-8000-000000000004'),
  1::bigint, 'one note remains');
select is((select occurred_at from public.baby_notes where baby_id = '78000000-0000-4000-8000-000000000004'),
  now() - interval '1 day', 'the original time is preserved');

select throws_ok($$ select public.sync_offline_care(
  '78000000-0000-4000-8000-000000000005', auth.uid(), '78000000-0000-4000-8000-000000000004',
  'diaper', now(), '{"condition":"wet"}'
) $$, '22023', 'offline_care_operation_mismatch', 'the same operation cannot change record kind');

set local request.jwt.claim.sub = '78000000-0000-4000-8000-000000000002';
select throws_ok($$ select public.sync_offline_care(
  '78000000-0000-4000-8000-000000000006', auth.uid(), '78000000-0000-4000-8000-000000000004',
  'note', now(), '{"content":"Permission check"}'
) $$, '42501', 'offline_care_not_allowed', 'a read-only family member cannot sync a record');

select * from finish();
rollback;
