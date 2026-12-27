import { stateContext } from "./state-context";
import { getState } from "./mock-store";
import postgres from "postgres";
import { env } from "./env";
import type { Address, User } from "./types";
import { makeId } from "./utils";

export function getShippingAddress(userId: string) {
  return getState().addresses.find((address) => address.userId === userId) ?? null;
}

export function hasShippingAddress(userId: string) {
  const address = getShippingAddress(userId);
  return Boolean(address?.recipientName && address.line1 && address.city && address.state && address.zip);
}

export function upsertShippingAddress(input: Omit<Address, "id">) {
  const existing = getShippingAddress(input.userId);
  if (existing) {
    Object.assign(existing, input);
    return existing;
  }

  const address: Address = {
    id: makeId("addr"),
    ...input
  };
  getState().addresses.push(address);
  return address;
}

export async function persistProfileToDatabase(input: { user: User; address: Address | null }) {
  if (stateContext.getStore() || process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1" || process.env.VITEST === "true") return;
  const databaseUrl = env.POSTGRES_URL ?? process.env.BLINKBOX_POSTGRES_URL;
  if (!databaseUrl) return;

  const sql = postgres(databaseUrl, { max: 1 });
  try {
    await sql`
      insert into users (
        id,
        email,
        name,
        role,
        is_admin,
        status,
        pending_email,
        timezone,
        about_yourself,
        email_verified_at,
        last_login_at,
        created_at
      )
      values (
        ${input.user.id},
        ${input.user.email ?? null},
        ${input.user.name},
        ${input.user.role},
        ${input.user.isAdmin},
        ${input.user.status},
        ${input.user.pendingEmail ?? null},
        ${input.user.timezone},
        ${input.user.aboutYourself ?? null},
        ${input.user.emailVerifiedAt ? new Date(input.user.emailVerifiedAt) : null},
        ${input.user.lastLoginAt ? new Date(input.user.lastLoginAt) : null},
        ${new Date(input.user.createdAt)}
      )
      on conflict (id) do update set
        email = excluded.email,
        name = excluded.name,
        role = excluded.role,
        is_admin = excluded.is_admin,
        status = excluded.status,
        pending_email = excluded.pending_email,
        timezone = excluded.timezone,
        about_yourself = excluded.about_yourself,
        email_verified_at = excluded.email_verified_at,
        last_login_at = excluded.last_login_at
    `;

    if (input.address) {
      await sql`
        insert into addresses (
          id,
          user_id,
          recipient_name,
          line1,
          line2,
          city,
          state,
          zip,
          country
        )
        values (
          ${input.address.id},
          ${input.address.userId},
          ${input.address.recipientName},
          ${input.address.line1},
          ${input.address.line2 ?? null},
          ${input.address.city},
          ${input.address.state},
          ${input.address.zip},
          ${input.address.country}
        )
        on conflict (id) do update set
          recipient_name = excluded.recipient_name,
          line1 = excluded.line1,
          line2 = excluded.line2,
          city = excluded.city,
          state = excluded.state,
          zip = excluded.zip,
          country = excluded.country
      `;
    }
  } finally {
    await sql.end({ timeout: 1 });
  }
}
