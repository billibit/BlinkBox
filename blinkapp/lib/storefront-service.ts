import { getState } from "./mock-store";
import { NextResponse } from "next/server";

export function isStorefrontOpen() { return getState().storefrontOpen; }
export function requireOpenStorefront() {
  if (!isStorefrontOpen()) throw new Error("BlinkBox is closed for new purchases");
}
export function closedResponse() {
  return NextResponse.json({ error: "BlinkBox is temporarily closed" }, { status: 503 });
}
