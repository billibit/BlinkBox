import { AsyncLocalStorage } from "node:async_hooks";
import type { AppState } from "./types";

export const stateContext = new AsyncLocalStorage<AppState>();

export function usesDatabase() {
  return process.env.VITEST !== "true" && (process.env.VERCEL === "1" || (process.env.VERCEL_ENV === "preview" || process.env.VERCEL_ENV === "production") || (process.env.NODE_ENV !== "test" && process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT !== "1" && Boolean(process.env.POSTGRES_URL ?? process.env.BLINKBOX_POSTGRES_URL)));
}
