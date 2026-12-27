import { createHash, randomBytes } from "crypto";
import { Resend } from "resend";
import { env } from "./env";
import { getState } from "./mock-store";
import { makeId, nowIso } from "./utils";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createEmailLoginToken(input: { userId: string; email: string }) {
  const token = randomBytes(32).toString("base64url");
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
  getState().emailLoginTokens.push({
    id: makeId("emailtoken"),
    userId: input.userId,
    email: input.email.trim().toLowerCase(),
    tokenHash: hashToken(token),
    createdAt,
    expiresAt
  });
  return token;
}

export async function sendEmailUpgradeLink(input: {
  userId: string;
  email: string;
  requestUrl: string;
}) {
  const token = createEmailLoginToken({ userId: input.userId, email: input.email });
  const origin = new URL(input.requestUrl).origin;
  const link = `${origin}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
  const text = `Open this link to finish your BlinkBox account setup:\n\n${link}`;

  if (process.env.VITEST === "true" || process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1" || !env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    if (process.env.VITEST !== "true" && process.env.NODE_ENV !== "production" && process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1") console.log(`[BlinkBox local demo] Email login link: ${link}`);
    return { link, sent: false };
  }

  try {
    const resend = new Resend(env.RESEND_API_KEY);
    const response = await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: input.email,
      subject: "Finish your BlinkBox account",
      text
    });
    if (response.error) return { link, sent: false };
    return { link, sent: true };
  } catch {
    console.warn("[BlinkBox] Could not send email login link");
    return { link, sent: false };
  }
}

export function consumeEmailLoginToken(token: string) {
  const tokenHash = hashToken(token);
  const match = getState().emailLoginTokens.find(
    (candidate) =>
      candidate.tokenHash === tokenHash &&
      !candidate.usedAt &&
      new Date(candidate.expiresAt).getTime() > Date.now()
  );
  if (!match) return null;
  match.usedAt = nowIso();
  return match;
}
