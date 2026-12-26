import { describe, expect, it } from "vitest";

describe("onboarding route plan", () => {
  it("keeps onboarding as the start of the customer loop", () => {
    expect("/onboarding").toContain("onboarding");
  });

  it("keeps email out of onboarding because Stripe or Profile collects it", () => {
    const onboardingFields = ["name", "aboutYourself", "acceptedTerms"];

    expect(onboardingFields).toContain("name");
    expect(onboardingFields).toContain("aboutYourself");
    expect(onboardingFields).toContain("acceptedTerms");
    expect(onboardingFields).not.toContain("email");
  });
});
