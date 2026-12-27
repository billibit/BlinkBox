import { getAdminUser } from "@/lib/auth";
import { withRouteState } from "@/lib/database-state";
import { getState } from "@/lib/mock-store";
import { reconcileGiftRefund } from "@/lib/payment-service";
import { createGiftRefund } from "@/lib/stripe";
import { NextResponse } from "next/server";
async function refund(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await getAdminUser()) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const { id } = await params;
  const order = getState().orders.find(candidate => candidate.id === id);
  if (!order || !["manual_fulfillment", "paid", "fulfilled"].includes(order.status)) return NextResponse.json({ error: "Order not refundable" }, { status: 409 });
  const url = new URL("/admin/orders", request.url);
  try { reconcileGiftRefund(await createGiftRefund(order)); }
  catch { url.searchParams.set("error", "Refund not confirmed. Check Stripe before retrying."); }
  return NextResponse.redirect(url, 303);
}
export const POST = withRouteState(refund);
