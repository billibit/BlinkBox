import { getCurrentUser } from "@/lib/auth";
import {
  getBudgetPeriod,
  persistBudgetToDatabase,
  upsertBudget
} from "@/lib/budget-service";
import { getDefaultPaymentMethod, startPaymentSetup } from "@/lib/payment-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  budgetAmount: z.coerce.number().min(5).max(500).optional(),
  monthlyLimit: z.coerce.number().min(5).max(500).optional(),
  periodType: z.enum(["weekly", "monthly", "custom"]).default("monthly"),
  periodIntervalCount: z.coerce.number().int().min(1).max(12).default(1),
  status: z.enum(["active", "paused"]).default("active"),
  paused: z.enum(["true", "false"]).optional()
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const input = schema.parse(Object.fromEntries(formData));
  const budgetAmount = input.budgetAmount ?? input.monthlyLimit;
  if (!budgetAmount) {
    return NextResponse.json({ error: "Budget amount is required" }, { status: 400 });
  }

  const budget = upsertBudget({
    userId: user.id,
    budgetAmountCents: Math.round(budgetAmount * 100),
    periodType: input.periodType,
    periodIntervalCount: input.periodIntervalCount,
    status: input.paused ? (input.paused === "true" ? "paused" : "active") : input.status,
    userAgent: request.headers.get("user-agent") ?? "blinkbox-local",
    ipAddress: request.headers.get("x-forwarded-for") ?? "127.0.0.1"
  });
  const period = getBudgetPeriod(budget);

  // Vitest imports route handlers directly; browser E2E should still exercise DB persistence.
  if (period && process.env.VITEST !== "true") {
    await persistBudgetToDatabase({ user, budget, period });
  }

  if (!getDefaultPaymentMethod(user.id)) {
    const session = await startPaymentSetup(user.id);
    return NextResponse.redirect(new URL(session.url, request.url));
  }

  return NextResponse.redirect(new URL("/budget", request.url));
}
