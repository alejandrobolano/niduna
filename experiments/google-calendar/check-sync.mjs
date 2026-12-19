import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const { PGlite } = await import(pathToFileURL(resolve(process.argv[2], 'dist/index.js')).href);
const db = new PGlite();
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const family = '00000000-0000-4000-8000-000000000003';
const other = '00000000-0000-4000-8000-000000000004';
const baby = '00000000-0000-4000-8000-000000000005';
const sibling = '00000000-0000-4000-8000-000000000006';
const unrelated = '00000000-0000-4000-8000-000000000007';

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema private;
    create schema vault;
    create table vault.secrets (id uuid primary key default gen_random_uuid(), secret text);
    create view vault.decrypted_secrets as select id, secret as decrypted_secret from vault.secrets;
    create function vault.create_secret(value text) returns uuid language sql as $$
      insert into vault.secrets(secret) values (value) returning id
    $$;
    create function vault.update_secret(secret_id uuid, value text) returns void language sql as $$
      update vault.secrets set secret = value where id = secret_id
    $$;
    create schema cron;
    create function cron.schedule(text,text,text) returns bigint language sql as $$ select 1::bigint $$;
    create table public.family_members (family_id uuid, user_id uuid, primary key (family_id,user_id));
    create table public.babies (id uuid, family_id uuid, name text, life_stage text, archived_at timestamptz);
    create table public.care_events (baby_id uuid, event_type text, occurred_at timestamptz, deleted_at timestamptz);
    insert into public.family_members values ('${family}','${a}'), ('${other}','${b}');
    insert into public.babies values ('${baby}','${family}','Luna','born',null),
      ('${sibling}','${family}','Sol','born',null), ('${unrelated}','${other}','Other','born',null);
    insert into public.care_events select '${baby}', 'feeding', now() - n * interval '1 hour', null
      from unnest(array[1, 4, 7]) n;
  `);
  await db.exec(await readFile(new URL('../../supabase/migrations/20261219160523_google_calendar_feeding.sql', import.meta.url), 'utf8'));
  const query = async (sql, args = []) => (await db.query(sql, args)).rows;
  await db.exec('set role authenticated');
  await assert.rejects(() => query('select feeding_calendar_connection($1,$2,\'status\')', [a, family]), { code: '42501' });
  await db.exec('set role service_role');
  const begin = await query("select feeding_calendar_connection($1,$2,'begin') as r", [a, family]);
  const state = begin[0].r.state;
  assert.deepEqual(await query('select * from feeding_calendar_consume($1,$2)', [state,b]), []);
  assert.equal((await query('select * from feeding_calendar_consume($1,$2)', [state,a])).length, 1);
  assert.deepEqual(await query('select * from feeding_calendar_consume($1,$2)', [state,a]), []);
  assert.equal((await query("select feeding_calendar_save($1,$2,'fixture') as saved", [a,other]))[0].saved, false);
  assert.equal((await query("select feeding_calendar_save($1,$2,'fixture') as saved", [a,family]))[0].saved, true);
  const [claim] = await query('select * from feeding_calendar_claim()');
  assert.deepEqual(await query('select * from feeding_calendar_claim()'), []);
  const lease = [claim.link_id, claim.lease_id];
  const snapshot = await query('select * from feeding_calendar_snapshot($1,$2)', lease);
  assert.deepEqual(snapshot.map(({ baby_id }) => baby_id).sort(), [baby,sibling]);
  assert.equal(snapshot.find(({ baby_id }) => baby_id === baby).average_interval, 180);
  const reserve = () => query("select * from feeding_calendar_event_rows($1,$2,$3,'reserve')", [...lease,baby]);
  const id = (await reserve())[0].event_id;
  assert.equal((await reserve())[0].event_id, id);
  await query("select * from feeding_calendar_event_rows($1,$2,$3,'confirm',$4)", [...lease,baby,JSON.stringify({start:'19:00'})]);
  assert.equal((await reserve())[0].event_id, id);
  await query("select feeding_calendar_connection($1,$2,'disconnect')", [a,family]);
  assert.deepEqual(await query('select * from feeding_calendar_snapshot($1,$2)', lease), []);
  await query("select feeding_calendar_maintain($1,$2,'success')", lease);
  const [cleanup] = await query('select * from feeding_calendar_claim()');
  assert.equal(cleanup.cleanup, true);
  assert.equal((await query("select feeding_calendar_maintain($1,$2,'forget') as ok", [cleanup.link_id,cleanup.lease_id]))[0].ok, true);
  await db.exec('reset role');
  assert.equal((await query('select count(*)::int as n from vault.secrets'))[0].n, 0);
  console.log('Passed: family isolation, single-use OAuth state, stable event ID, worker lease and disconnect cleanup.');
} finally { await db.close(); }
