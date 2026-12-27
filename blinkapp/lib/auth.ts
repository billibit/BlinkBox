import { usesDatabase } from "./state-context";
import { getState } from "./mock-store";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { User } from "./types";
import { nowIso } from "./utils";

const ANONYMOUS_COOKIE = "bb_anonymous_id";
const SESSION_COOKIE = "bb_session";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function cookieSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret && usesDatabase()) throw new Error("AUTH_SECRET is required");
  return secret ?? "blinkbox-local-dev-secret";
}

function signUserId(userId: string, cookie: string) {
  const signature = createHmac("sha256", cookieSecret()).update(cookie + ":" + userId).digest("base64url");
  return `${userId}.${signature}`;
}

function verifySignedUserId(cookie: string, value?: string) {
  if (!value) return null;
  const separator = value.lastIndexOf(".");
  if (separator <= 0) return null;

  const userId = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  const expected = signUserId(userId, cookie).slice(separator + 1);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length) return null;

  return timingSafeEqual(signatureBuffer, expectedBuffer) ? userId : null;
}

function findUserBySignedCookie(cookie: string, value?: string) {
  const userId = verifySignedUserId(cookie, value);
  if (!userId) return null;
  return getState().users.find((user) => user.id === userId) ?? null;
}

export async function getOfficialSessionUser() {
  const cookieStore = await cookies();
  return findUserBySignedCookie(SESSION_COOKIE, cookieStore.get(SESSION_COOKIE)?.value);
}

export async function getAdminUser() {
  const user = await getOfficialSessionUser();
  return user?.role === "admin" && user.isAdmin && user.status === "verified" ? user : null;
}

export async function getCurrentUser(options: { allowSeedFallback?: boolean } = {}) {
  const cookieStore = await cookies();
  const sessionUser = findUserBySignedCookie(SESSION_COOKIE, cookieStore.get(SESSION_COOKIE)?.value);
  if (sessionUser?.role === "user") return sessionUser;

  const anonymousUser = findUserBySignedCookie(ANONYMOUS_COOKIE, cookieStore.get(ANONYMOUS_COOKIE)?.value);
  if (anonymousUser?.role === "user" && (!usesDatabase() || !anonymousUser.email)) return anonymousUser;

  if (!usesDatabase() && (options.allowSeedFallback ?? true)) {
    return getState().users.find((user) => user.role === "user") ?? null;
  }

  return null;
}

export async function setAnonymousUserCookie(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(ANONYMOUS_COOKIE, signUserId(userId, ANONYMOUS_COOKIE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: COOKIE_MAX_AGE_SECONDS,
    path: "/"
  });
}

export async function setOfficialSessionCookie(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, signUserId(userId, SESSION_COOKIE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: COOKIE_MAX_AGE_SECONDS,
    path: "/"
  });
}

export function createAnonymousUser(input: {
  name?: string;
  pendingEmail?: string;
  aboutYourself?: string;
  timezone?: string;
}) {
  const user: User = {
    id: `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    email: null,
    pendingEmail: input.pendingEmail,
    name: input.name?.trim() || "BlinkBox Guest",
    role: "user",
    isAdmin: false,
    status: input.pendingEmail ? "email_pending" : "anonymous",
    timezone: input.timezone ?? "America/Los_Angeles",
    aboutYourself: input.aboutYourself,
    createdAt: nowIso()
  };
  getState().users.push(user);
  return user;
}

export function findUserByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  return getState().users.find(
    (user) => user.email?.toLowerCase() === normalized || user.pendingEmail?.toLowerCase() === normalized
  );
}

export async function requireAdmin() {
  const admin = await getAdminUser();
  if (!admin) {
    throw new Error("Admin access denied.");
  }

  return admin;
}
