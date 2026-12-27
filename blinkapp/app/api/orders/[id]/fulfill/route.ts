import { withRouteState } from "@/lib/database-state";
import { requireAdmin } from "@/lib/auth";
import { fulfillOrder } from "@/lib/order-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  trackingCode: z.string().optional(),
  deliveryMessage: z.string().trim().max(2000).optional(),
  fulfillmentNotes: z.string().min(1)
});

async function handlePOST(request: Request, context: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await context.params;
  const formData = await request.formData();
  const input = schema.parse(Object.fromEntries(formData));
  try {
    fulfillOrder({
      orderId: id,
      trackingCode: input.trackingCode,
      deliveryMessage: input.deliveryMessage,
      fulfillmentNotes: input.fulfillmentNotes
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Fulfilment blocked";
    return NextResponse.redirect(
      new URL(`/admin/orders?error=${encodeURIComponent(message)}`, request.url),
      303
    );
  }

  return NextResponse.redirect(new URL("/admin/orders", request.url), 303);
}

export const POST = withRouteState(handlePOST);
