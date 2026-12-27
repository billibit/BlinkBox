import { withRouteState } from "@/lib/database-state";
import { consumeEmailLoginToken } from "@/lib/email-login-service";
import { getState } from "@/lib/mock-store";
import { setOfficialSessionCookie } from "@/lib/auth";
import { nowIso } from "@/lib/utils";
import { NextResponse } from "next/server";

async function handleGET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(new URL("/login?error=missing_token", request.url));
  }

  const loginToken = consumeEmailLoginToken(token);
  if (!loginToken) {
    return NextResponse.redirect(new URL("/login?error=invalid_token", request.url));
  }

  const state = getState();
  const user = state.users.find((candidate) => candidate.id === loginToken.userId);
  if (!user || (user.pendingEmail !== loginToken.email && user.email !== loginToken.email)) {
    return NextResponse.redirect(new URL("/login?error=missing_user", request.url));
  }

  if (user.isAdmin || user.role === "admin") {
    return NextResponse.redirect(new URL("/login?next=/admin", request.url), 303);
  }

  const conflictingUser = state.users.find(
    (candidate) =>
      candidate.id !== user.id &&
      candidate.status === "verified" &&
      candidate.email?.toLowerCase() === loginToken.email
  );
  if (conflictingUser) {
    return NextResponse.redirect(new URL("/login?error=email_conflict", request.url));
  }

  user.email = loginToken.email;
  user.pendingEmail = undefined;
  user.status = "verified";
  user.emailVerifiedAt = nowIso();
  user.lastLoginAt = nowIso();

  await setOfficialSessionCookie(user.id);
  return NextResponse.redirect(new URL("/budget", request.url));
}

export const GET = withRouteState(handleGET);
