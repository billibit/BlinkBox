import { tags } from "@/lib/preferences";
import { getAdminUser } from "@/lib/auth";
import { withRouteState } from "@/lib/database-state";
import { getState } from "@/lib/mock-store";
import { makeId } from "@/lib/utils";
import { NextResponse } from "next/server";
import { z } from "zod";
const schema = z.object({ moodTags: z.string().max(500).optional(), personalityTags: z.string().max(500).optional(), id: z.string().optional(), name: z.string().trim().min(1).max(255), type: z.enum(["physical", "digital"]), category: z.string().trim().min(1).max(120), price: z.coerce.number().min(0.5).max(500), stock: z.coerce.number().int().min(0).max(10000), supplierNotes: z.string().max(5000), active: z.enum(["true", "false"]) });
export const POST = withRouteState(async (request: Request) => {
  if (!await getAdminUser()) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const result = schema.safeParse(Object.fromEntries(await request.formData()));
  if (!result.success) return NextResponse.json({ error: "Invalid catalog item" }, { status: 400 });
  const { id, price, active, moodTags, personalityTags, ...fields } = result.data;
  const catalog = getState().catalog;
  const existing = id ? catalog.find(item => item.id === id) : undefined;
  if (id && !existing) return NextResponse.json({ error: "Gift not found" }, { status: 404 });
  const item = {
    ...fields,
    moodTags: moodTags === undefined ? existing?.moodTags ?? [] : tags(moodTags),
    personalityTags: personalityTags === undefined ? existing?.personalityTags ?? [] : tags(personalityTags),
    priceCents: Math.round(price * 100), active: active === "true" };
  if (existing) Object.assign(existing, item);
  else catalog.push({ ...item, id: makeId("gift") });
  return NextResponse.redirect(new URL("/admin/catalog", request.url), 303);
});
