import { getState } from "./mock-store";

export function getDefaultPaymentMethod(userId: string) {
  return (
    getState().paymentMethods.find(
      (method) => method.userId === userId && method.default && method.setupComplete
    ) ?? null
  );
}

export function revokeDefaultPaymentSetup(userId: string) {
  const state = getState();
  for (const session of state.checkoutSetupSessions) {
    if (session.userId === userId && session.status === "created") session.status = "failed";
  }
  const methods = state.paymentMethods.filter((method) => method.userId === userId && method.default);
  for (const method of methods) {
    method.setupComplete = false;
    method.default = false;
  }

  const budget = [...state.budgets].reverse().find((candidate) => candidate.userId === userId);
  if (budget) {
    budget.paymentMethodId = undefined;
    budget.status = "paused";
  }

  return methods.length > 0;
}
