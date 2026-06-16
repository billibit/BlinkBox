import { requireAdmin } from "@/lib/auth";
import { approveDecision } from "@/lib/decision-service";
import { NextResponse } from "next/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await context.params;
  try {
    await approveDecision(id, admin.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to approve decision";
    const url = new URL("/admin/decisions", request.url);
    url.searchParams.set("error", message);
    return NextResponse.redirect(url, 303);
  }

  return NextResponse.redirect(new URL("/admin/orders", request.url), 303);
}
