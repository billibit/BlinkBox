import { beforeEach, vi } from "vitest";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined }) }));
beforeEach(() => { vi.setSystemTime(new Date("2026-06-07T12:00:00Z")); });
