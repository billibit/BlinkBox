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
