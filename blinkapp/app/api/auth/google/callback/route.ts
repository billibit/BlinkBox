import { googleClient, googleAdmin, previewOrigin } from "@/lib/admin-google";
import { setOfficialSessionCookie } from "@/lib/auth";
import { withDatabaseState } from "@/lib/database-state";
import { nowIso } from "@/lib/utils";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const fail = () => NextResponse.redirect(previewOrigin + "/login?next=/admin&error=google", 303);
  if (url.origin !== previewOrigin) return new NextResponse(null, { status: 403 });
  const code = url.searchParams.get("code");
  const client = await googleClient();
  if (!client || !code) return fail();
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error || !data.user || !data.session?.provider_token) return fail();
  const identity = data.user;
  const id = await withDatabaseState(() => {
    const admin = googleAdmin(identity);
    if (!admin) return null;
    admin.status = "verified";
    admin.pendingEmail = undefined;
    admin.emailVerifiedAt ??= nowIso();
    admin.lastLoginAt = nowIso();
    return admin.id;
  });
  if (!id) return fail();
  await setOfficialSessionCookie(id);
  return NextResponse.redirect(previewOrigin + "/admin", 303);
}
