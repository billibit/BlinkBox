import { getAdminUser } from "@/lib/auth";
import { withDatabaseState } from "@/lib/database-state";
import { prepareDecisionApproval, chargeApprovedOrder } from "@/lib/decision-service";
import { NextResponse } from "next/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const orderId = await withDatabaseState(async () => {
      const admin = await getAdminUser();
      if (!admin) return null;
      return prepareDecisionApproval(id, admin.id).id;
    });
    if (!orderId) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    const error = await withDatabaseState(async () => {
      try { await chargeApprovedOrder(orderId); return null; }
      catch { return "Payment is pending. Check Stripe before retrying."; }
    });
    const url = new URL("/admin/orders", request.url);
    if (error) url.searchParams.set("error", error);
    return NextResponse.redirect(url, 303);
  } catch (error) {
    const url = new URL("/admin/decisions", request.url);
    url.searchParams.set("error", error instanceof Error ? error.message : "Unable to approve decision");
    return NextResponse.redirect(url, 303);
  }
}
