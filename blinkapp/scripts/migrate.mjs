import postgres from 'postgres';
import { readFile } from 'node:fs/promises';
const url = process.env.POSTGRES_URL_NON_POOLING ?? process.env.BLINKBOX_POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL ?? process.env.BLINKBOX_POSTGRES_URL;
if (!url) throw new Error('Staging database URL required');
if (process.env.VERCEL_ENV === 'production') throw new Error('Production migrations disabled');
const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 10 });
try {
  await sql.begin(async tx => {
    await tx`create schema if not exists blinkbox_staging`;
    await tx`revoke all on schema blinkbox_staging from public`;
    await tx`set local search_path to blinkbox_staging, pg_catalog`;
    await tx`select pg_advisory_xact_lock(hashtext('blinkbox-staging-state'))`;
    await tx`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
    const names = ['0000_initial_schema','0001_identity_terms','0002_staging_completion','0003_gift_preferences','0004_gift_limits'];
    for (const name of names) {
      if ((await tx`select name from schema_migrations where name=${name}`).length) continue;
      await tx.unsafe(await readFile(new URL(`../drizzle/${name}.sql`, import.meta.url), 'utf8'));
      await tx`insert into schema_migrations (name) values (${name})`;
    }
  });
  if (process.env.VERCEL_ENV === 'preview') {
    const [store] = await sql`select is_open from blinkbox_staging.storefront_settings where id='storefront'`;
    if (typeof store?.is_open !== 'boolean') throw new Error('Staging storefront settings missing');
    console.log('Verified staging storefront', store.is_open ? 'Open' : 'Closed');
  }
  console.log('Staging schema migrations applied');
} finally { await sql.end(); }
