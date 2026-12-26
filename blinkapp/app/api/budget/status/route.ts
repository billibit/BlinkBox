import { isStorefrontOpen, closedResponse } from "@/lib/storefront-service";
import { withRouteState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { getBudgetPeriod, getLatestBudget, persistBudgetToDatabase } from "@/lib/budget-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  status: z.enum(["active", "paused"])
});

async function handlePOST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const budget = getLatestBudget(user.id);
  if (!budget) {
    return NextResponse.redirect(new URL("/budget?setup=budget_required", request.url), 303);
  }

  const formData = await request.formData();
  const input = schema.parse(Object.fromEntries(formData));
  if (input.status === "active" && !isStorefrontOpen()) return closedResponse();
  budget.status = input.status;

  if (process.env.VITEST !== "true") {
    await persistBudgetToDatabase({ user, budget, period: getBudgetPeriod(budget) });
  }

  return NextResponse.redirect(new URL("/budget?setup=status_updated", request.url), 303);
}

export const POST = withRouteState(handlePOST);
