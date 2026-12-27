import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "../app/api/profile/route";
import { getShippingAddress } from "../lib/address-service";
import { getState, resetStateForTests } from "../lib/mock-store";

function profileRequest(input: {
  email: string;
  name: string;
  aboutYourself: string;
  recipientName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) formData.set(key, value);
  }

  return new Request("http://localhost/api/profile", {
    method: "POST",
    body: formData
  });
}

describe("profile route", () => {
  beforeEach(() => resetStateForTests());

  it("updates email, personal info, and shipping without verifying the email", async () => {
    const response = await POST(
      profileRequest({
        email: "new-alex@example.com",
        name: "Alex Profile",
        aboutYourself: "Tea, puzzles, and practical desk gifts.",
        recipientName: "Alex Profile",
        line1: "500 Market St",
        line2: "Suite 5",
        city: "San Francisco",
        state: "CA",
        zip: "94105",
        country: "US"
      })
    );

    const user = getState().users.find((candidate) => candidate.id === "user_beta_1");
    const address = getShippingAddress("user_beta_1");

    expect(response.headers.get("location")).toBe("http://localhost/profile?saved=1&email=sent");
    expect(user?.email).toBe("alex@example.com");
    expect(user?.pendingEmail).toBe("new-alex@example.com");
    expect(user?.status).toBe("email_pending");
    expect(user?.name).toBe("Alex Profile");
    expect(user?.aboutYourself).toBe("Tea, puzzles, and practical desk gifts.");
    expect(address).toMatchObject({
      recipientName: "Alex Profile",
      line1: "500 Market St",
      line2: "Suite 5",
      city: "San Francisco",
      state: "CA",
      zip: "94105",
      country: "US"
    });
    expect(getState().emailLoginTokens[0]?.email).toBe("new-alex@example.com");
  });
});
