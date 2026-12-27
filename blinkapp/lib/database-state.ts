import postgres from "postgres";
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

export async function withDatabaseState<T>(operation: () => T | Promise<T>, write = true): Promise<T> {
  if (!usesDatabase() || stateContext.getStore()) return operation();
  const outgoing: string[] = [];
  const result = await (database().begin(async tx => {
    if (!write) await tx`set transaction isolation level repeatable read`;
    await tx`set local search_path to ${tx(schema)}, pg_catalog`;
    if (isProduction) {
      const [identity] = await tx`select current_user as role, current_schema() as namespace`;
      if (identity.role !== "blinkbox_runtime" || identity.namespace !== schema) throw new Error("Incorrect production database identity");
    }
    // Serialize MVP mutations, including storefront state and budget reservations.
    if (write) await tx`select pg_advisory_xact_lock(hashtext(${lock}))`;

    const data = {} as AppState;
    const settings = await tx<{ is_open: boolean; updated_by: string | null }[]>`select is_open, updated_by from storefront_settings where id = 'storefront'`;
    data.storefrontOpen = settings[0]?.is_open === true;
    data.storefrontUpdatedBy = settings[0]?.updated_by ?? undefined;
    for (const key of keys) {
      const rows = await tx<{ row: Row }[]>`select row_to_json(t) as row from ${tx(tables[key])} t`;
      (data[key] as unknown as Row[]) = rows.map(({ row }) => decode(row));
    }
    const before = write ? structuredClone(data) : undefined;
    const result = await stateContext.run(data, operation);
    if (before) {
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
  return (props: P) => withDatabaseState(() => page(props), false);
}
