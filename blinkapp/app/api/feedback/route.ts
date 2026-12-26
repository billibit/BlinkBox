import { withRouteState } from "@/lib/database-state";
import { createFeedback } from "@/lib/feedback-service";
import { getCurrentUser } from "@/lib/auth";
import { getOrderView } from "@/lib/order-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  orderId: z.string().min(1),
  rating: z.coerce.number().min(1).max(5),
  liked: z.enum(["true", "false"]),
  comment: z.string().optional()
});

async function handlePOST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const input = schema.parse(Object.fromEntries(formData));
  const order = getOrderView(input.orderId);
  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  createFeedback({
    orderId: input.orderId,
    rating: input.rating,
    liked: input.liked === "true",
    comment: input.comment ?? ""
  });

  return NextResponse.redirect(new URL("/gifts", request.url), 303);
}

export const POST = withRouteState(handlePOST);
