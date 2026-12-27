import { isStorefrontOpen, closedResponse } from "@/lib/storefront-service";
import { withRouteState } from "@/lib/database-state";
import {
  createAnonymousUser,
  getCurrentUser,
  setAnonymousUserCookie
} from "@/lib/auth";
import { getState } from "@/lib/mock-store";
import { recordTermsAcceptance, renderGeneralTermsText } from "@/lib/terms-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(1),
  personality: z.enum(["cozy", "curious", "bright"]).optional(),
  giftFormat: z.enum(["digital", "physical", "either"]).optional(),
  favoriteCategories: z.string().trim().max(500).optional(),
  blockedCategories: z.string().trim().max(500).optional(),
  aboutYourself: z.string().min(1),
  acceptedTerms: z.literal("on").optional()
});

async function handlePOST(request: Request) {
  if (!isStorefrontOpen()) return closedResponse();
  const formData = await request.formData();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return NextResponse.redirect(new URL("/onboarding?error=invalid", request.url), 303);
  const input = parsed.data;
  if (input.acceptedTerms !== "on") {
    return NextResponse.redirect(new URL("/onboarding?error=terms_required", request.url), 303);
  }

  let user = await getCurrentUser({ allowSeedFallback: false });
  if (!user) {
    user = createAnonymousUser({
      name: input.name,
      aboutYourself: input.aboutYourself
    });
    await setAnonymousUserCookie(user.id);
  }

  const stateUser = getState().users.find((candidate) => candidate.id === user.id);
  if (stateUser) {
    stateUser.name = input.name;
    stateUser.aboutYourself = input.aboutYourself;
    for (const key of ["personality", "giftFormat", "favoriteCategories", "blockedCategories"] as const) {
      if (input[key] !== undefined) Object.assign(stateUser, { [key]: input[key] });
    }
  }

  recordTermsAcceptance({
    userId: user.id,
    termsType: "general",
    text: renderGeneralTermsText(),
    ipAddress: request.headers.get("x-forwarded-for") ?? "127.0.0.1",
    userAgent: request.headers.get("user-agent") ?? "blinkbox-local"
  });

  return NextResponse.redirect(new URL("/budget", request.url), 303);
}

export const POST = withRouteState(handlePOST);
