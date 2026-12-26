import { getAdminUser } from "@/lib/auth";
import { withRouteState } from "@/lib/database-state";
import { getState } from "@/lib/mock-store";
import { NextResponse } from "next/server";

export const POST = withRouteState(async (request: Request) => {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const form = await request.formData();
  const status = form.get("status");
  if (status !== "open" && status !== "closed") return NextResponse.json({ error: "Invalid storefront status" }, { status: 400 });
  getState().storefrontOpen = status === "open";
  getState().storefrontUpdatedBy = admin.id;
  return NextResponse.redirect(new URL("/admin", request.url), 303);
});
