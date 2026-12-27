import { expect, test } from "vitest";
import { googleAdmin } from "@/lib/admin-google";
import { POST } from "@/app/api/auth/google/route";

function identity(email: string, verified = true, provider = "google") {
  return { email, email_confirmed_at: "2026-01-01", identities: [{
    provider, id: "test", identity_id: "test", user_id: "test",
    identity_data: { email, email_verified: verified }
  }] };
}

test("matches only an existing admin by a verified Google identity", () => {
  expect(googleAdmin(identity("OPERATOR@blinkbox.test"))?.id).toBe("admin_1");
  expect(googleAdmin(identity("alex@example.com"))).toBeNull();
  expect(googleAdmin(identity("unknown@example.com"))).toBeNull();
  expect(googleAdmin(identity("operator@blinkbox.test", false))).toBeNull();
  expect(googleAdmin(identity("operator@blinkbox.test", true, "github"))).toBeNull();
  expect(googleAdmin({ ...identity("alex@example.com"), email: "operator@blinkbox.test" })).toBeNull();
});

test("rejects cross-origin sign-in initiation", async () => {
  const response = await POST(new Request("https://preview.blinkboxai.com/api/auth/google", {
    method: "POST", headers: { origin: "https://example.com" }
  }));
  expect(response.status).toBe(403);
});

test("email links cannot initiate or restore administrator sessions", async () => {
  const { resetStateForTests, getState } = await import("@/lib/mock-store");
  const { POST: email } = await import("@/app/api/identity/email/route");
  const { GET: verify } = await import("@/app/api/auth/verify-email/route");
  const { createEmailLoginToken } = await import("@/lib/email-login-service");
  resetStateForTests();
  const address = "operator@blinkbox.test";
  const body = new FormData();
  body.set("email", address);
  const response = await email(new Request("http://localhost/api/identity/email", { method: "POST", body }));
  expect(response.headers.get("location")).toContain("next=/admin");
  expect(getState().emailLoginTokens).toHaveLength(0);
  const token = createEmailLoginToken({ userId: "admin_1", email: address });
  const result = await verify(new Request("http://localhost/api/auth/verify-email?token=" + token));
  expect(result.headers.get("location")).toBe("http://localhost/login?next=/admin");
});
