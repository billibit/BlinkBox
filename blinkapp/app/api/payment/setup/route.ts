import { isStorefrontOpen, closedResponse } from "@/lib/storefront-service";
import { withRouteState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { getLatestBudget } from "@/lib/budget-service";
import { startPaymentSetup } from "@/lib/payment-service";
import { hasAcceptedCurrentTerms } from "@/lib/terms-service";
import { NextResponse } from "next/server";

async function handlePOST(request: Request) {
  if (!isStorefrontOpen()) return closedResponse();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const budget = getLatestBudget(user.id);
  if (!hasAcceptedCurrentTerms(user.id, "general")) {
    return NextResponse.redirect(new URL("/onboarding?error=terms_required", request.url), 303);
  }
  if (!budget) {
    return NextResponse.redirect(new URL("/budget?setup=budget_required", request.url), 303);
  }

  const session = await startPaymentSetup({ user, requestUrl: request.url });
  return NextResponse.redirect(new URL(session.url, request.url), 303);
}

export const POST = withRouteState(handlePOST);
