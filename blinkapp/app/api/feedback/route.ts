import { withRouteState } from "@/lib/database-state";
import { createFeedback } from "@/lib/feedback-service";
import { getCurrentUser } from "@/lib/auth";
import { getOrderView } from "@/lib/order-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  orderId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  liked: z.enum(["true", "false"]),
  comment: z.string().optional()
});

async function handlePOST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return NextResponse.json({ error: "Invalid feedback" }, { status: 400 });
  const input = parsed.data;
  const order = getOrderView(input.orderId);
  if (!order || order.userId !== user.id || order.status !== "fulfilled") {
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
