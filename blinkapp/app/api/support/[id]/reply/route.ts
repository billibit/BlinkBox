import { withRouteState } from "@/lib/database-state";
import { requireAdmin } from "@/lib/auth";
import { resolveSupportRequest } from "@/lib/support-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  resolution: z.string().min(1)
});

async function handlePOST(request: Request, context: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await context.params;
  const formData = await request.formData();
  const input = schema.parse(Object.fromEntries(formData));
  resolveSupportRequest(id, input.resolution);

  return NextResponse.redirect(new URL("/admin/support", request.url), 303);
}

export const POST = withRouteState(handlePOST);
