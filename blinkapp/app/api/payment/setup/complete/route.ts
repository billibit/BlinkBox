import { withRouteState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import {
  getBudgetPeriod,
  getLatestBudget,
  persistBudgetToDatabase
} from "@/lib/budget-service";
import { getShippingAddress, hasShippingAddress, persistProfileToDatabase } from "@/lib/address-service";
import { completePaymentSetupFromSession } from "@/lib/payment-service";
import { NextResponse } from "next/server";

async function handleGET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) {
    return NextResponse.redirect(new URL("/budget?setup=failed", request.url));
  }

  try {
    await completePaymentSetupFromSession({ userId: user.id, sessionId, requestUrl: request.url });
    const budget = getLatestBudget(user.id);
    if (budget && process.env.VITEST !== "true") {
      const period = getBudgetPeriod(budget);
      await persistBudgetToDatabase({ user, budget, period });
    }
    if (process.env.VITEST !== "true") {
      await persistProfileToDatabase({ user, address: getShippingAddress(user.id) });
    }
  } catch {
    return NextResponse.redirect(new URL("/budget?setup=failed", request.url));
  }

  const profileParams = new URLSearchParams();
  const updatedUser = await getCurrentUser();
  if (!updatedUser?.email && !updatedUser?.pendingEmail) {
    profileParams.set("email", "required");
  }
  if (!hasShippingAddress(user.id)) {
    profileParams.set("shipping", "required");
  }
  if (profileParams.size > 0) {
    return NextResponse.redirect(new URL(`/profile?${profileParams.toString()}`, request.url));
  }

  return NextResponse.redirect(new URL("/budget/complete", request.url));
}

export const GET = withRouteState(handleGET);
