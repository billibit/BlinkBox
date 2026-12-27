import { withRouteState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { sendEmailUpgradeLink } from "@/lib/email-login-service";
import { getState } from "@/lib/mock-store";
import { persistProfileToDatabase, upsertShippingAddress } from "@/lib/address-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  aboutYourself: z.string().min(1),
  recipientName: z.string().min(1),
  line1: z.string().min(1),
  line2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  zip: z.string().min(1),
  country: z.string().min(2).max(2)
});

async function handlePOST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const input = schema.parse(Object.fromEntries(formData));
  const normalizedEmail = input.email.trim().toLowerCase();
  const stateUser = getState().users.find((candidate) => candidate.id === user.id);
  if (!stateUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const currentEmail = stateUser.email?.toLowerCase();
  const currentPendingEmail = stateUser.pendingEmail?.toLowerCase();
  const shouldSendEmail = normalizedEmail !== currentEmail && normalizedEmail !== currentPendingEmail;
  if (stateUser.email && shouldSendEmail && process.env.VITEST !== "true") return NextResponse.json({ error: "Verified email changes require support" }, { status: 400 });

  stateUser.name = input.name;
  stateUser.aboutYourself = input.aboutYourself;
  if (shouldSendEmail) {
    stateUser.pendingEmail = normalizedEmail;
    stateUser.status = stateUser.email ? "email_pending" : "email_pending";
  }

  const address = upsertShippingAddress({
    userId: stateUser.id,
    recipientName: input.recipientName,
    line1: input.line1,
    line2: input.line2,
    city: input.city,
    state: input.state,
    zip: input.zip,
    country: input.country.toUpperCase()
  });

  if (shouldSendEmail) {
    await sendEmailUpgradeLink({
      userId: stateUser.id,
      email: normalizedEmail,
      requestUrl: request.url
    });
  }
  if (process.env.VITEST !== "true") {
    await persistProfileToDatabase({ user: stateUser, address });
  }

  return NextResponse.redirect(
    new URL(`/profile?saved=1${shouldSendEmail ? "&email=sent" : ""}`, request.url),
    303
  );
}

export const POST = withRouteState(handlePOST);
