import { googleClient, adminOrigin } from "@/lib/admin-google";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (new URL(request.url).origin !== adminOrigin || request.headers.get("origin") !== adminOrigin)
    return new NextResponse(null, { status: 403 });
  const client = await googleClient();
  if (client) {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: adminOrigin + "/api/auth/google/callback", skipBrowserRedirect: true,
        queryParams: { prompt: "select_account" } }
    });
    if (!error && data.url) return NextResponse.redirect(data.url, 303);
  }
  return NextResponse.redirect(adminOrigin + "/login?next=/admin&error=google", 303);
}
