import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

if (!process.argv[2]) throw new Error('Provide the path to the PGlite package directory.');
const { PGlite } = await import(pathToFileURL(resolve(process.argv[2], 'dist/index.js')).href);
const db = new PGlite();
const migration = await readFile(new URL('../../supabase/migrations/20261217205525_scope_mcp_feeding_access.sql', import.meta.url), 'utf8');
const consentFix = await readFile(new URL('../../supabase/migrations/20261217215742_fix_mcp_first_consent.sql', import.meta.url), 'utf8');
const connectionStatusMigration = await readFile(new URL('../../supabase/migrations/20261217220105_mcp_connection_status.sql', import.meta.url), 'utf8');
const historyMigration = await readFile(new URL('../../supabase/migrations/20261218211422_mcp_care_history_consent.sql', import.meta.url), 'utf8');

const userA = '00000000-0000-4000-8000-000000000001';
const userB = '00000000-0000-4000-8000-000000000002';
const familyA = '00000000-0000-4000-8000-000000000003';
const familyB = '00000000-0000-4000-8000-000000000004';
const babyA = '00000000-0000-4000-8000-000000000005';
const babyB = '00000000-0000-4000-8000-000000000006';
const babyEmpty = '00000000-0000-4000-8000-000000000007';

try {
  // Minimal model of existing Niduna RLS and foreign keys; no production connection.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema private;
    create schema auth;
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${userA}'), ('${userB}');
    grant usage on schema private, auth to authenticated;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table family_members (family_id uuid, user_id uuid, primary key (family_id, user_id));
    create table babies (
      family_id uuid, id uuid primary key, archived_at timestamptz, life_stage text,
      unique (family_id, id)
    );
    create table care_events (baby_id uuid, event_type text, occurred_at timestamptz, deleted_at timestamptz);
    alter table family_members enable row level security;
    alter table babies enable row level security;
    alter table care_events enable row level security;
    grant select on family_members, babies, care_events to authenticated;
    create policy memberships on family_members for select to authenticated using (user_id = auth.uid());
    create policy baby_access on babies for select to authenticated using (
      exists (select 1 from family_members m where m.family_id = babies.family_id)
    );
    create policy care_access on care_events for select to authenticated using (
      exists (select 1 from babies b where b.id = care_events.baby_id)
    );
    insert into family_members values ('${familyA}', '${userA}'), ('${familyB}', '${userB}');
    insert into babies values ('${familyA}', '${babyA}', null, 'born'),
      ('${familyB}', '${babyB}', null, 'born'), ('${familyA}', '${babyEmpty}', null, 'born');
    insert into care_events values
      ('${babyA}', 'feeding', '2025-01-21 12:17Z', null),
      ('${babyA}', 'feeding', '2025-01-21 11:17Z', null),
      ('${babyA}', 'diaper', '2025-01-21 15:00Z', null),
      ('${babyA}', 'feeding', '2025-01-21 14:00Z', now()),
      ('${babyA}', 'feeding', '2099-01-01 14:00Z', null),
      ('${babyB}', 'feeding', '2025-01-21 16:43Z', null);
    alter table care_events add column id uuid not null default gen_random_uuid(),
      add column ended_at timestamptz, add column amount_milliliters integer,
      add column notes text default 'not part of the MCP response';
  `);
  await db.exec(migration);
  await db.exec(consentFix);
  await db.exec(connectionStatusMigration);
  await db.exec(historyMigration);
  await db.query('insert into private.mcp_feeding_pilot_users values ($1,$2,$3)', [userA, familyA, babyA]);

  const asUser = async (id) => {
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  };
  const create = async (family, baby, provider) =>
    (await db.query('select create_mcp_feeding_connection($1,$2,$3) as id', [family, baby, provider])).rows[0].id;
  const read = async (id, provider) =>
    (await db.query('select * from get_mcp_latest_feeding($1,$2)', [id, provider])).rows;
  const revoke = (id) => db.query('select revoke_mcp_feeding_connection($1)', [id]);
  const status = (baby) => db.query('select provider,status from get_mcp_feeding_connection_status($1) order by provider', [baby]);

  await db.exec('set role anon');
  await assert.rejects(() => read(userA, 'chatgpt'), { code: '42501' });
  await asUser(userA);
  assert.deepEqual((await status(babyA)).rows, []);
  await db.query("select issue_mcp_feeding_code($1,$2,'chatgpt','code-a','client-a','https://fixture.invalid','challenge-a')", [familyA, babyA]);
  assert.deepEqual((await status(babyA)).rows, [{ provider: 'chatgpt', status: 'pending' }]);
  const connectionA = (await db.query("select id from list_mcp_feeding_connections($1) where provider='chatgpt'", [babyA])).rows[0].id;
  const connectionAMuse = await create(familyA, babyA, 'muse');
  await assert.rejects(() => db.query(
    "select issue_mcp_feeding_code($1,$2,'chatgpt','wrong-baby','client-a','https://fixture.invalid','challenge-a')", [familyA, babyEmpty],
  ), { code: '42501' });
  const exchange = (challenge) => db.query(
    "select exchange_mcp_feeding_code('code-a','client-a','https://fixture.invalid',$1,'token-a') as issued", [challenge],
  );
  const tokenRead = () => db.query("select * from read_mcp_feeding_token('token-a')");
  await assert.rejects(() => tokenRead(), { code: '42501' });
  const historyIssue = (user, family, baby, code, provider = 'chatgpt') => db.query(
    "select issue_mcp_care_history_code($1,$2,$3,$4,$5,'client','https://fixture.invalid','challenge') as ok",
    [user, family, baby, provider, code],
  );
  const historyExchange = (code, token) => db.query(
    "select exchange_mcp_care_history_code($1,'client','https://fixture.invalid','challenge',$2) as ok",
    [code, token],
  );
  const historyRead = (token, kind = 'history', from = '2025-01-21', to = '2025-01-22') => db.query(
    'select items from read_mcp_care_history_token($1,$2,$3,$4)', [token, kind, from, to],
  );
  await assert.rejects(() => historyIssue(userA, familyA, babyA, 'unauth'), { code: '42501' });
  await assert.rejects(() => historyRead('token-a'), { code: '42501' });
  await db.exec('set role service_role');
  assert.equal((await exchange('wrong')).rows[0].issued, false);
  assert.equal((await exchange('challenge-a')).rows[0].issued, true);
  assert.equal((await exchange('challenge-a')).rows[0].issued, false);
  assert.deepEqual((await tokenRead()).rows, [{ status: 'found', occurred_at: new Date('2025-01-21T12:17Z') }]);
  assert.deepEqual((await historyRead('token-a')).rows, []);
  assert.equal((await historyIssue(userA, familyB, babyB, 'wrong-family')).rows[0].ok, false);
  assert.equal((await historyIssue(userA, familyA, babyB, 'wrong-child')).rows[0].ok, false);
  assert.equal((await historyIssue(userA, familyA, babyA, 'history-a')).rows[0].ok, true);
  assert.equal((await historyIssue(userB, familyB, babyB, 'history-b', 'muse')).rows[0].ok, true);
  assert.equal((await historyExchange('history-a', 'history-token-a')).rows[0].ok, true);
  assert.equal((await historyExchange('history-a', 'replay')).rows[0].ok, false);
  assert.equal((await historyExchange('history-b', 'history-token-b')).rows[0].ok, true);
  assert.deepEqual((await db.query("select * from read_mcp_feeding_token('history-token-a')")).rows, []);
  const historyA = (await historyRead('history-token-a')).rows[0].items;
  assert.deepEqual(historyA.map((item) => item.event_type), ['diaper', 'feeding', 'feeding']);
  assert.ok(historyA.every((item) => !('notes' in item) && !('row_id' in item)));
  assert.equal((await historyRead('history-token-b')).rows[0].items[0].occurred_at, '2025-01-21T16:43:00+00:00');
  assert.deepEqual((await historyRead('history-token-a', 'history', '2025-01-01', '2025-03-01')).rows, []);
  await db.exec('reset role');
  await db.query(`
    insert into care_events (baby_id, event_type, occurred_at, deleted_at) values
      ($1, 'feeding', now() - interval '7 hours', null),
      ($1, 'feeding', now() - interval '4 hours', null),
      ($1, 'feeding', now() - interval '1 hour', null),
      ($1, 'feeding', now() - interval '2 hours', now()),
      ($1, 'feeding', now() - interval '25 hours', null),
      ($2, 'feeding', now() - interval '10 hours', null),
      ($2, 'feeding', now() - interval '6 hours', null),
      ($2, 'feeding', now() - interval '2 hours', null)
  `, [babyA, babyB]);
  await db.exec('set role service_role');
  for (const [token, interval] of [['history-token-a', 180], ['history-token-b', 240]]) {
    const [rhythm] = (await historyRead(token, 'feeding_rhythm')).rows[0].items;
    assert.equal(rhythm.feeding_count, 3);
    assert.equal(rhythm.average_interval_minutes, interval);
  }
  assert.deepEqual((await historyRead('token-a', 'feeding_rhythm')).rows, []);
  await db.exec('reset role');
  await db.exec("delete from care_events where occurred_at between now() - interval '26 hours' and now()");
  await asUser(userA);
  assert.deepEqual((await status(babyA)).rows, [
    { provider: 'chatgpt', status: 'connected' }, { provider: 'muse', status: 'inactive' },
  ]);
  await assert.rejects(() => db.query('select token_hash from private.mcp_feeding_oauth_tokens'), { code: '42501' });
  assert.deepEqual(await read(connectionA, 'chatgpt'), [{ status: 'found', occurred_at: new Date('2025-01-21T12:17Z') }]);
  assert.deepEqual(await read(connectionA, 'muse'), []);
  await assert.rejects(() => create(familyB, babyB, 'chatgpt'), { code: '42501' });
  await assert.rejects(() => create(familyB, babyA, 'chatgpt'), { code: '42501' });
  assert.deepEqual(await read(await create(familyA, babyEmpty, 'chatgpt'), 'chatgpt'), [
    { status: 'empty', occurred_at: null },
  ]);

  await asUser(userB);
  assert.deepEqual((await status(babyA)).rows, []);
  const connectionB = (await db.query("select id from list_mcp_feeding_connections($1) where provider='muse'", [babyB])).rows[0].id;
  await assert.rejects(() => db.query(
    "select issue_mcp_feeding_code($1,$2,'muse','code-b','client-b','https://fixture.invalid','challenge-b')", [familyB, babyB],
  ), { code: '42501' });
  assert.deepEqual(await read(connectionB, 'muse'), [{ status: 'found', occurred_at: new Date('2025-01-21T16:43Z') }]);
  assert.deepEqual(await read(connectionA, 'chatgpt'), []);
  await revoke(connectionA);
  await asUser(userA);
  assert.equal((await read(connectionA, 'chatgpt')).length, 1);
  await revoke(connectionA);
  assert.deepEqual(await read(connectionA, 'chatgpt'), []);
  assert.deepEqual((await status(babyA)).rows, [{ provider: 'muse', status: 'inactive' }]);
  await db.exec('set role service_role');
  assert.deepEqual((await tokenRead()).rows, []);
  assert.deepEqual((await historyRead('history-token-a')).rows, []);
  assert.deepEqual((await historyRead('history-token-a', 'feeding_rhythm')).rows, []);
  await asUser(userA);
  assert.equal((await read(connectionAMuse, 'muse')).length, 1);
  await db.exec('reset role');
  await db.query('delete from family_members where family_id = $1 and user_id = $2', [familyA, userA]);
  await asUser(userA);
  assert.deepEqual(await read(connectionAMuse, 'muse'), []);
  await db.exec('reset role');
  await db.query('insert into family_members values ($1,$2)', [familyA, userA]);
  await asUser(userA);
  assert.deepEqual(await read(connectionAMuse, 'muse'), []);
  await asUser(userB);
  assert.equal((await read(connectionB, 'muse')).length, 1);
  await db.exec('reset role');
  await db.query('delete from family_members where family_id = $1 and user_id = $2', [familyB, userB]);
  await db.exec('set role service_role');
  assert.deepEqual((await historyRead('history-token-b')).rows, []);
  console.log('Passed: PostgreSQL family isolation, provider scope, no-records, explicit revocation, removal and rejoin.');
} finally {
  await db.close();
}
