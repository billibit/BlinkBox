import { isStorefrontOpen, closedResponse } from "@/lib/storefront-service";
import { withRouteState } from "@/lib/database-state";
import { requireAdmin } from "@/lib/auth";
import { runDueSchedules } from "@/lib/schedule-service";
import { NextResponse } from "next/server";

async function handlePOST(request: Request) {
  if (!isStorefrontOpen()) return closedResponse();
  await requireAdmin();
  runDueSchedules();
  return NextResponse.redirect(new URL("/admin/decisions", request.url), 303);
}

export const POST = withRouteState(handlePOST);
