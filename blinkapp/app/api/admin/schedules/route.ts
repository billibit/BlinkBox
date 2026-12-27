import { getAdminUser } from "@/lib/auth";
import { withRouteState } from "@/lib/database-state";
import { getState } from "@/lib/mock-store";
import { NextResponse } from "next/server";

export const POST = withRouteState(async (request: Request) => {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const form = await request.formData();
  const action = form.get("action");
  if (action !== "pause" && action !== "resume") {
    return NextResponse.json({ error: "Invalid schedule action" }, { status: 400 });
  }
  const userId = form.get("userId");
  const schedules = getState().schedules.filter(row => row.userId === userId);
  if (!schedules.length) return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
  for (const schedule of schedules) schedule.paused = action === "pause";
  console.info("Gift schedule updated", { adminId: admin.id, userId, action });
  return NextResponse.redirect(new URL("/admin/users", request.url), 303);
});
