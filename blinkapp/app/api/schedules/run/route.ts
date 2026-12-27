import { isDeployment } from "@/lib/env";
import { isStorefrontOpen, closedResponse } from "@/lib/storefront-service";
import { withDatabaseState } from "@/lib/database-state";
import { requireAdmin } from "@/lib/auth";
import { duePlans, runDueSchedules } from "@/lib/schedule-service";
import { recommend, type PickResult } from "@/lib/recommendation";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const asOf = new Date();
  const target = new URL("/admin/decisions", request.url);
  let picks: Map<string, PickResult> | undefined;
  if (isDeployment) {
    const plans = await withDatabaseState(async () => {
      await requireAdmin();
      return isStorefrontOpen() ? duePlans(asOf) : null;
    }, false);
    if (!plans) return closedResponse();
    const token = request.headers.get("x-vercel-oidc-token");
    const results = await Promise.allSettled(plans.map(async plan => {
      if (!token) throw new Error("Missing deployment identity");
      return [plan.key, await recommend(plan.options, token)] as const;
    }));
    picks = new Map();
    for (const result of results) {
      if (result.status === "fulfilled") picks.set(...result.value);
      else {
        const message = result.reason?.message;
        const cause = /^(Gateway HTTP \d{3}|Missing deployment identity)$/.test(message) ? message : "Invalid or timed out response";
        target.searchParams.set("error", "Recommendation unavailable. " + cause + ". Retry the due schedule.");
      }
    }
  }
  return withDatabaseState(async () => {
    if (!isStorefrontOpen()) return closedResponse();
    await requireAdmin();
    runDueSchedules(asOf, picks);
    return NextResponse.redirect(target, 303);
  });
}
