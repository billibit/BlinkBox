import { makeId } from "./utils";

export async function createSetupSession(userId: string) {
  const setupIntentId = makeId("seti_demo");

  return {
    id: setupIntentId,
    userId,
    mode: "setup" as const,
    clientSecret: `${setupIntentId}_secret_demo`,
    url: `/payment/setup?setup_intent=${setupIntentId}`
  };
}

export async function createPaymentIntent(input: {
  userId: string;
  amountCents: number;
  idempotencyKey: string;
}) {
  return {
    id: makeId("pi_demo"),
    status: "succeeded" as const,
    amount: input.amountCents,
    userId: input.userId,
    idempotencyKey: input.idempotencyKey
  };
}
