import { getCurrentUser } from "@/lib/auth";
import {
  getBudgetPeriod,
  getLatestBudget,
  persistBudgetToDatabase
} from "@/lib/budget-service";
import { completeDemoPaymentSetup } from "@/lib/payment-service";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  completeDemoPaymentSetup(user.id);
  const budget = getLatestBudget(user.id);
  if (budget && process.env.VITEST !== "true") {
    const period = getBudgetPeriod(budget);
    await persistBudgetToDatabase({ user, budget, period });
  }

  return NextResponse.redirect(new URL("/budget?setup=complete", request.url));
}
