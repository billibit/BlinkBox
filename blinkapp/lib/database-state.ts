import postgres from "postgres";
import { cache } from "react";
import { getState } from "./mock-store";
import { env, isProduction, isDeployment } from "./env";
import { stateContext, usesDatabase } from "./state-context";
import type { AppState } from "./types";

const schema = isProduction ? "blinkbox_production" : "blinkbox_staging";
const lock = isProduction ? "blinkbox-production-state" : "blinkbox-staging-state";
const tables = {
  users: "users", addresses: "addresses", emailLoginTokens: "email_login_tokens",
  termsAcceptances: "terms_acceptances", paymentMethods: "payment_methods",
  budgets: "payment_budgets", budgetPeriods: "budget_periods", budgetReservations: "budget_reservations",
  checkoutSetupSessions: "checkout_setup_sessions", schedules: "gift_schedules", catalog: "gift_items",
  decisions: "decisions", orders: "orders", ledger: "ledger_entries", feedback: "feedback",
  support: "support_requests", stripeEvents: "stripe_events", notifications: "notifications"
} as const;
type Collection = keyof typeof tables;
type Row = Record<string, unknown> & { id: string };
const keys = Object.keys(tables) as Collection[];
const jsonTextFields = new Set(["moodTags", "personalityTags", "riskFlags"]);
const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (key: string) => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
function decode(row: Row): Row {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => {
    const field = key === "is_default" ? "default" : camel(key);
    return [field, value === null ? undefined : jsonTextFields.has(field) ? JSON.parse(String(value)) : (typeof value === "string" && (field.endsWith("At") || field === "periodStart" || field === "periodEnd")) ? new Date(value).toISOString() : value];
  })) as Row;
}
function encode(row: Row, previous?: Row) {
  return Object.fromEntries([...new Set([...Object.keys(previous ?? {}), ...Object.keys(row)])].map(field => [field === "default" ? "is_default" : snake(field), row[field] === undefined ? null : jsonTextFields.has(field) ? JSON.stringify(row[field]) : row[field]]));
}
let pool: ReturnType<typeof postgres> | undefined;
function database() {
  if (!env.POSTGRES_URL) throw new Error("Database not configured");
  return pool ??= postgres(env.POSTGRES_URL, { max: 2, prepare: false, connect_timeout: 10 });
}

function checkRole(role: string) {
  if (isProduction && role !== "blinkbox_runtime") throw new Error("Incorrect production database identity");
}

// The public landing page only needs the current emergency switch.
export async function readStorefrontOpen() {
  if (!usesDatabase() || stateContext.getStore()) return getState().storefrontOpen;
  const sql = database();
  const [row] = await sql<{ role: string; open: boolean | null }[]>`
    select current_user as role,
      (select is_open from ${sql(schema)}.storefront_settings where id = 'storefront') as open
  `;
  checkRole(row.role);
  return row.open === true;
}

type Snapshot = Record<Collection, Row[] | null> & {
  role: string;
  settings: { is_open: boolean; updated_by: string | null } | null;
};

// A single statement gives every collection the same PostgreSQL snapshot.
// Fully qualified names also work through the transaction pool without session state.
async function readSnapshot(sql: postgres.ISql): Promise<AppState> {
  const columns = keys.map(key => sql`
    (select json_agg(t) from ${sql(schema)}.${sql(tables[key])} as t) as ${sql(key)}
  `).reduce((left, right) => sql`${left}, ${right}`);
  const [row] = await sql<Snapshot[]>`
    select current_user as role,
      (select row_to_json(s) from ${sql(schema)}.storefront_settings s where id = 'storefront') as settings,
      ${columns}
  `;
  checkRole(row.role);
  const data = {} as AppState;
  data.storefrontOpen = row.settings?.is_open === true;
  data.storefrontUpdatedBy = row.settings?.updated_by ?? undefined;
  for (const key of keys) {
    (data[key] as unknown as Row[]) = (row[key] ?? []).map(decode);
  }
  return data;
}

// React scopes this to one server render. Never reuse a snapshot across requests or writes.
const pageSnapshot = cache(() => readSnapshot(database()));

export async function withDatabaseState<T>(operation: () => T | Promise<T>, write = true): Promise<T> {
  if (!usesDatabase() || stateContext.getStore()) return operation();
  if (!write) return stateContext.run(await readSnapshot(database()), operation);
  const outgoing: string[] = [];
  const result = await (database().begin(async tx => {
    await tx`set local search_path to ${tx(schema)}, pg_catalog`;
    if (isProduction) {
      const [identity] = await tx`select current_user as role, current_schema() as namespace`;
      if (identity.role !== "blinkbox_runtime" || identity.namespace !== schema) throw new Error("Incorrect production database identity");
    }
    // Serialize MVP mutations, including storefront state and budget reservations.
    await tx`select pg_advisory_xact_lock(hashtext(${lock}))`;

    const data = await readSnapshot(tx);
    const before = structuredClone(data);
    const result = await stateContext.run(data, operation);
    for (const key of keys) {
      const oldRows = new Map((before[key] as unknown as Row[]).map(row => [row.id, row]));
      for (const row of data[key] as unknown as Row[]) {
        const old = oldRows.get(row.id);
        if (JSON.stringify(old) === JSON.stringify(row)) continue;
        if (key === "notifications" && !old) outgoing.push(row.id);
        const record = encode(row, old);
        const fields = Object.keys(record);
        // JSON populate uses PostgreSQL's native column types and handles nullable columns.
        // Build each assignment explicitly. postgres.js treats arrays after UPDATE as indexed objects.
        const updates = fields.filter(field => field !== "id")
          .map(field => tx`${tx(field)} = excluded.${tx(field)}`)
          .reduce((left, right) => tx`${left}, ${right}`);
        await tx`insert into ${tx(tables[key])} (${tx(fields)}) select ${tx(fields)}
          from jsonb_populate_record(null::${tx(tables[key])}, ${JSON.stringify(record)}::text::jsonb)
          on conflict (id) do update set ${updates}`;
      }
    }
    if (before.storefrontOpen !== data.storefrontOpen) {
      await tx`update storefront_settings set is_open=${data.storefrontOpen}, updated_by=${data.storefrontUpdatedBy ?? null}, updated_at=now() where id='storefront'`;
    }
    return result;
  }) as Promise<T>);
  // Never send on rollback or hold the transaction lock during provider I/O.
  if (outgoing.length && isDeployment && env.RESEND_API_KEY && env.RESEND_FROM_EMAIL) {
    try {
      const { flushNotifications } = await import("./notification-service");
      await flushNotifications(outgoing);
    } catch {
      console.warn("[BlinkBox] Notification pending for retry");
    }
  }
  return result;
}

export function withRouteState<A extends unknown[], T>(handler: (...args: A) => Promise<T>) {
  return (...args: A) => withDatabaseState(() => handler(...args));
}
export function withPageState<P, T>(page: (props: P) => T | Promise<T>) {
  return async (props: P) => {
    if (!usesDatabase() || stateContext.getStore()) return page(props);
    return stateContext.run(await pageSnapshot(), () => page(props));
  };
}
