import { getAdminUser } from "@/lib/auth";
import { withDatabaseState } from "@/lib/database-state";
import { flushNotifications } from "@/lib/notification-service";
import { NextResponse } from "next/server";
export async function POST(request: Request) {
  if (!await withDatabaseState(getAdminUser, false)) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  try { await flushNotifications(); }
  catch { return NextResponse.json({ error: "Staging email unavailable" }, { status: 503 }); }
  return NextResponse.redirect(new URL("/admin", request.url), 303);
}
