import { listOrdersForUser } from "@/lib/order-service";
import { withRouteState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { createSupportRequest } from "@/lib/support-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  type: z.enum(["refund", "replacement", "question"]),
  orderId: z.string().optional(),
  message: z.string().trim().min(1).max(5000)
});

async function handlePOST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const input = parsed.data;
  if (input.orderId && !listOrdersForUser(user.id).some(order => order.id === input.orderId)) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  createSupportRequest({
    userId: user.id,
    orderId: input.orderId || undefined,
    type: input.type,
    message: input.message
  });

  return NextResponse.redirect(new URL("/support", request.url), 303);
}

export const POST = withRouteState(handlePOST);
