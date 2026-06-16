import { getState } from "./mock-store";

export function getDefaultPaymentMethod(userId: string) {
  return (
    getState().paymentMethods.find(
      (method) => method.userId === userId && method.default && method.setupComplete
    ) ?? null
  );
}
