import { withDatabaseState } from "./database-state";
import { Resend } from "resend";
import { env, isProduction } from "./env";
import { getState } from "./mock-store";
import { usesDatabase } from "./state-context";
import { nowIso } from "./utils";

export function enqueueNotification(input: { id: string; userId: string; subject: string; message: string }) {
  if (getState().notifications.some(n => n.id === input.id)) return;
  getState().notifications.push({ ...input, status: "pending", createdAt: nowIso() });
}

export async function flushNotifications(ids?: string[]) {
  if (!usesDatabase() || !env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) throw new Error("Email not configured");
  const resend = new Resend(env.RESEND_API_KEY);
  const pending = await withDatabaseState(() => getState().notifications.flatMap(note => {
    if (note.status !== "pending" || (ids && !ids.includes(note.id))) return [];
    if (Date.now() - Date.parse(note.createdAt) > 23 * 60 * 60 * 1000) return [];
    const user = getState().users.find(u => u.id === note.userId && u.status === "verified");
    return user?.email ? [{ note, to: user.email }] : [];
  }).slice(0, 10), false);
  const sent = new Set<string>();
  for (const { note, to } of pending) {
    try {
      const options = { idempotencyKey: `blinkbox-${isProduction ? "production" : "preview"}/${note.id}`, signal: AbortSignal.timeout(6000) };
      const result = await resend.emails.send({
        from: env.RESEND_FROM_EMAIL, to, subject: `${isProduction ? "[BlinkBox]" : "[BlinkBox Staging]"} ${note.subject}`, text: note.message
      }, options);
      if (result.data?.id) sent.add(note.id);
    } catch { /* Keep pending for retry using the same key. */ }
  }
  if (sent.size) await withDatabaseState(() => {
    for (const note of getState().notifications) {
      if (!sent.has(note.id) || note.status !== "pending") continue;
      note.status = "sent";
      note.sentAt = nowIso();
    }
  });
  return sent.size;
}
