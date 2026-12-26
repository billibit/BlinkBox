import { withRouteState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { revokeDefaultPaymentSetup } from "@/lib/payment-method-service";
import { NextResponse } from "next/server";

async function handlePOST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  revokeDefaultPaymentSetup(user.id);
  return NextResponse.redirect(new URL("/budget?setup=revoked", request.url), 303);
}

export const POST = withRouteState(handlePOST);
