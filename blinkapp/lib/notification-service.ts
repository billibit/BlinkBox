import { Resend } from "resend";
import { env } from "./env";
import { getState } from "./mock-store";
import { usesDatabase } from "./state-context";
import { nowIso } from "./utils";

export function enqueueNotification(input: { id: string; userId: string; subject: string; message: string }) {
  if (getState().notifications.some(n => n.id === input.id)) return;
  getState().notifications.push({ ...input, status: "pending", createdAt: nowIso() });
}

// Staging operator explicitly flushes the durable outbox. Never send test messages
// to an unverified address or use the production-domain link in a staging email.
export async function flushNotifications() {
  if (!usesDatabase() || !env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL || process.env.VERCEL_ENV === "production") throw new Error("Staging email not configured");
  const resend = new Resend(env.RESEND_API_KEY);
  let sent = 0;
  for (const note of getState().notifications.filter(n => n.status === "pending").slice(0, 10)) {
    const user = getState().users.find(u => u.id === note.userId && u.status === "verified" && u.email);
    if (!user?.email) continue;
    if (Date.now() - new Date(note.createdAt).getTime() > 23 * 60 * 60 * 1000) continue;
    try {
      const result = await resend.emails.send({ from: env.RESEND_FROM_EMAIL, to: user.email, subject: `[BlinkBox Staging] ${note.subject}`, text: note.message }, { idempotencyKey: `blinkbox-preview/${note.id}` });
      if (result.error) continue;
      note.status = "sent";
      note.sentAt = nowIso();
      sent += 1;
    } catch { /* Keep pending for operator retry using the same key. */ }
  }
  return sent;
}
