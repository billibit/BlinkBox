import postgres from 'postgres';
import { randomUUID } from 'node:crypto';
const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Provide the authorized staging admin email');
if (process.env.VERCEL_ENV === 'production') throw new Error('Production provisioning disabled');
const url = process.env.POSTGRES_URL_NON_POOLING ?? process.env.BLINKBOX_POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL ?? process.env.BLINKBOX_POSTGRES_URL;
if (!url) throw new Error('Staging database URL required');
const sql = postgres(url, { max: 1, prepare: false });
try {
  await sql`insert into blinkbox_staging.users (id,email,name,role,is_admin,status) values (${randomUUID()},${email},'BlinkBox Admin','admin',true,'email_pending') on conflict (email) do update set role='admin',is_admin=true`;
  console.log('Staging admin provisioned; email verification required to sign in');
} finally { await sql.end(); }
