import { getState } from "@/lib/mock-store";
import { isStorefrontOpen, closedResponse } from "@/lib/storefront-service";
import { withRouteState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import {
  getBudgetPeriod,
  getLatestBudget,
  persistBudgetToDatabase,
  upsertBudget
} from "@/lib/budget-service";
import { startPaymentSetup } from "@/lib/payment-service";
import {
  BUDGET_TERMS_VERSION,
  hasAcceptedCurrentTerms,
  hashTermsText,
  persistTermsAcceptancesToDatabase,
  recordTermsAcceptance,
  renderBudgetPaymentTermsText
} from "@/lib/terms-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  budgetAmount: z.coerce.number().min(5).max(500).optional(),
  monthlyLimit: z.coerce.number().min(5).max(500).optional(),
  periodType: z.enum(["weekly", "monthly", "custom"]).default("monthly"),
  periodIntervalCount: z.coerce.number().int().min(1).max(12).default(1),
  status: z.enum(["active", "paused"]).optional(),
  paused: z.enum(["true", "false"]).optional()
});

async function handlePOST(request: Request) {
  if (!isStorefrontOpen()) return closedResponse();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  if (formData.get("acceptedBudgetTerms") !== "on") {
    return NextResponse.redirect(new URL("/budget?setup=consent_required", request.url), 303);
  }
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return NextResponse.json({ error: "Invalid budget" }, { status: 400 });
  const input = parsed.data;
  if (!hasAcceptedCurrentTerms(user.id, "general")) {
    return NextResponse.redirect(new URL("/onboarding?error=terms_required", request.url), 303);
  }
  const budgetAmount = input.budgetAmount ?? input.monthlyLimit;
  if (!budgetAmount) {
    return NextResponse.json({ error: "Budget amount is required" }, { status: 400 });
  }
  const existingBudget = getLatestBudget(user.id);
  if (getState().orders.some(order => order.userId === user.id && order.status === "payment_pending")) return NextResponse.json({ error: "Resolve the pending gift payment before changing budget terms" }, { status: 409 });
  const budgetAmountCents = Math.round(budgetAmount * 100);
  const budgetTermsText = renderBudgetPaymentTermsText({
    budgetAmountCents,
    currency: "usd",
    periodType: input.periodType,
    periodIntervalCount: input.periodIntervalCount
  });

  const budget = upsertBudget({
    userId: user.id,
    budgetAmountCents,
    periodType: input.periodType,
    periodIntervalCount: input.periodIntervalCount,
    status: input.paused
      ? input.paused === "true"
        ? "paused"
        : "active"
      : input.status ?? (existingBudget?.status === "paused" ? "paused" : "active"),
    userAgent: request.headers.get("user-agent") ?? "blinkbox-local",
    ipAddress: request.headers.get("x-forwarded-for") ?? "127.0.0.1",
    consentVersion: BUDGET_TERMS_VERSION,
    consentTextHash: hashTermsText(budgetTermsText)
  });
  recordTermsAcceptance({
    userId: user.id,
    termsType: "budget_payment",
    text: budgetTermsText,
    ipAddress: request.headers.get("x-forwarded-for") ?? "127.0.0.1",
    userAgent: request.headers.get("user-agent") ?? "blinkbox-local",
    subjectId: budget.id
  });
  const period = getBudgetPeriod(budget);

  // Vitest imports route handlers directly; browser E2E should still exercise DB persistence.
  if (period && process.env.VITEST !== "true") {
    await persistBudgetToDatabase({ user, budget, period });
    await persistTermsAcceptancesToDatabase(user.id);
  }

  const session = await startPaymentSetup({ user, requestUrl: request.url });
  return NextResponse.redirect(new URL(session.url, request.url), 303);
}

export const POST = withRouteState(handlePOST);
