import { googleClient, previewOrigin } from "@/lib/admin-google";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (new URL(request.url).origin !== previewOrigin || request.headers.get("origin") !== previewOrigin)
    return new NextResponse(null, { status: 403 });
  const client = await googleClient();
  if (client) {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: previewOrigin + "/api/auth/google/callback", skipBrowserRedirect: true,
        queryParams: { prompt: "select_account" } }
    });
    if (!error && data.url) return NextResponse.redirect(data.url, 303);
  }
  return NextResponse.redirect(previewOrigin + "/login?next=/admin&error=google", 303);
}
