import { z } from "zod";

const envSchema = z.object({
  AUTH_SECRET: z.string().optional(),
  POSTGRES_URL: z.string().optional(),
  POSTGRES_URL_NON_POOLING: z.string().optional(),
  POSTGRES_PRISMA_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_ACCOUNT_ID: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().optional()
});

export const isProduction = process.env.VERCEL_ENV === "production";
export const isDeployment = isProduction || process.env.VERCEL_ENV === "preview";

const rawEnv = {
  ...process.env,
  POSTGRES_URL: process.env.POSTGRES_URL ?? (isProduction ? undefined : process.env.BLINKBOX_POSTGRES_URL),
  POSTGRES_URL_NON_POOLING:
    process.env.POSTGRES_URL_NON_POOLING ?? process.env.BLINKBOX_POSTGRES_URL_NON_POOLING,
  POSTGRES_PRISMA_URL:
    process.env.POSTGRES_PRISMA_URL ?? process.env.BLINKBOX_POSTGRES_PRISMA_URL,
  NEXT_PUBLIC_SUPABASE_URL:
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.NEXT_PUBLIC_BLINKBOX_BLINKBOXSUPABASE_URL ??
    process.env.BLINKBOX_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_BLINKBOX_BLINKBOXSUPABASE_ANON_KEY,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_BLINKBOX_BLINKBOXSUPABASE_PUBLISHABLE_KEY ??
    process.env.BLINKBOX_SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY:
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.BLINKBOX_SUPABASE_SERVICE_ROLE_KEY
};

export const env = envSchema.parse(rawEnv);
