import { isStorefrontOpen, closedResponse } from "@/lib/storefront-service";
import { usesDatabase } from "@/lib/state-context";
import { withRouteState } from "@/lib/database-state";
import {
  createAnonymousUser,
  findUserByEmail,
  getCurrentUser,
  setAnonymousUserCookie
} from "@/lib/auth";
import { sendEmailUpgradeLink } from "@/lib/email-login-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  email: z.string().email()
});

async function handlePOST(request: Request) {
  const formData = await request.formData();
  const input = schema.parse(Object.fromEntries(formData));
  const email = input.email.trim().toLowerCase();
  let user = findUserByEmail(email) ?? (await getCurrentUser({ allowSeedFallback: false }));
  if (user?.isAdmin || user?.role === "admin") {
    return NextResponse.redirect(new URL("/login?next=/admin", request.url), 303);
  }
  if (!user) {
    if (!isStorefrontOpen()) return closedResponse();
    user = createAnonymousUser({ pendingEmail: email });
    await setAnonymousUserCookie(user.id);
  }

  if (usesDatabase() && user.email && user.email !== email) return NextResponse.json({ error: "Use your verified email" }, { status: 400 });
  user.pendingEmail = email;
  if (user.status !== "verified") user.status = "email_pending";
  const result = await sendEmailUpgradeLink({ userId: user.id, email, requestUrl: request.url });
  if (usesDatabase() && !result.sent) return NextResponse.redirect(new URL("/login?error=delivery_failed", request.url), 303);

  return NextResponse.redirect(new URL("/login?sent=1", request.url), 303);
}

export const POST = withRouteState(handlePOST);
