import { stateContext } from "./state-context";
import { createHash } from "crypto";
import postgres from "postgres";
import { env } from "./env";
import { getState } from "./mock-store";
import type { BudgetPeriodType, TermsType } from "./types";
import { makeId, nowIso } from "./utils";

export const GENERAL_TERMS_VERSION = "blinkbox-general-terms-v1";
export const BUDGET_TERMS_VERSION = "blinkbox-budget-payment-v1";

export function renderGeneralTermsText() {
  return [
    "BlinkBox is an AI-assisted surprise gifting service.",
    "You agree to provide accurate email and preference information, and to provide shipping information when BlinkBox asks for it after payment setup.",
    "BlinkBox may use your onboarding answers to recommend and prepare surprise gifts.",
    "During private beta, every AI gift decision requires admin approval before purchase, charge, order advancement, or fulfilment.",
    "You can contact support for refunds, replacements, account help, or cancellation questions."
  ].join("\n");
}

export function renderBudgetPaymentTermsText(input: {
  budgetAmountCents: number;
  currency: "usd";
  periodType: BudgetPeriodType;
  periodIntervalCount: number;
}) {
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: input.currency.toUpperCase()
  }).format(input.budgetAmountCents / 100);

  return [
    `You authorize BlinkBox to save your selected payment method for future approved gift charges.`,
    `Your selected budget is ${amount} every ${input.periodIntervalCount} ${input.periodType} period.`,
    "BlinkBox may create one or more off-session charges during an active period, but only within the remaining period budget.",
    "BlinkBox will not charge over-budget amounts off-session without additional approval.",
    "Refunds do not restore budget room in v1 unless BlinkBox updates this policy.",
    "During private beta, every AI gift decision requires admin approval before budget reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment."
  ].join("\n");
}

export function hashTermsText(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

export function hasAcceptedCurrentTerms(userId: string, termsType: TermsType) {
  const version = termsType === "general" ? GENERAL_TERMS_VERSION : BUDGET_TERMS_VERSION;
  return getState().termsAcceptances.some(
    (acceptance) =>
      acceptance.userId === userId &&
      acceptance.termsType === termsType &&
      acceptance.version === version
  );
}

export function recordTermsAcceptance(input: {
  userId: string;
  termsType: TermsType;
  text: string;
  ipAddress: string;
  userAgent: string;
  subjectId?: string;
}) {
  const version = input.termsType === "general" ? GENERAL_TERMS_VERSION : BUDGET_TERMS_VERSION;
  const textHash = hashTermsText(input.text);
  const existing = getState().termsAcceptances.find(
    (acceptance) =>
      acceptance.userId === input.userId &&
      acceptance.termsType === input.termsType &&
      acceptance.version === version &&
      acceptance.textHash === textHash &&
      acceptance.subjectId === input.subjectId
  );
  if (existing) return existing;

  const acceptance = {
    id: makeId("terms"),
    userId: input.userId,
    termsType: input.termsType,
    version,
    textHash,
    acceptedAt: nowIso(),
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    subjectId: input.subjectId
  };
  getState().termsAcceptances.push(acceptance);
  return acceptance;
}

export async function persistTermsAcceptancesToDatabase(userId: string) {
  if (stateContext.getStore() || process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1" || process.env.VITEST === "true") return;
  const databaseUrl = env.POSTGRES_URL ?? process.env.BLINKBOX_POSTGRES_URL;
  if (!databaseUrl) return;

  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const acceptances = getState().termsAcceptances.filter(
      (acceptance) => acceptance.userId === userId
    );
    for (const acceptance of acceptances) {
      await sql`
        insert into terms_acceptances (
          id,
          user_id,
          terms_type,
          version,
          text_hash,
          accepted_at,
          ip_address,
          user_agent,
          subject_id
        )
        values (
          ${acceptance.id},
          ${acceptance.userId},
          ${acceptance.termsType},
          ${acceptance.version},
          ${acceptance.textHash},
          ${new Date(acceptance.acceptedAt)},
          ${acceptance.ipAddress},
          ${acceptance.userAgent},
          ${acceptance.subjectId ?? null}
        )
        on conflict (id) do nothing
      `;
    }
  } finally {
    await sql.end({ timeout: 1 });
  }
}
