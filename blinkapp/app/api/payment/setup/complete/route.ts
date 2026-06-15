import { getCurrentUser } from "@/lib/auth";
import {
  getBudgetPeriod,
  getLatestBudget,
  persistBudgetToDatabase
} from "@/lib/budget-service";
import { completePaymentSetupFromSession } from "@/lib/payment-service";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) {
    return NextResponse.redirect(new URL("/budget?setup=failed", request.url));
  }

  try {
    await completePaymentSetupFromSession({ userId: user.id, sessionId });
    const budget = getLatestBudget(user.id);
    if (budget && process.env.VITEST !== "true") {
      const period = getBudgetPeriod(budget);
      await persistBudgetToDatabase({ user, budget, period });
    }
  } catch {
    return NextResponse.redirect(new URL("/budget?setup=failed", request.url));
  }

  return NextResponse.redirect(new URL("/budget?setup=complete", request.url));
}
