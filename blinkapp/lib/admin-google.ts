import { createClient, type User as SupabaseUser } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, isDeployment, isProduction } from "./env";
import { getState } from "./mock-store";

export const adminOrigin = isProduction ? "https://www.blinkboxai.com" : "https://preview.blinkboxai.com";

export async function googleClient() {
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key || !env.NEXT_PUBLIC_SUPABASE_URL || !isDeployment) return null;
  const jar = await cookies();
  const name = "__Host-bb-admin-pkce";
  // Persist only the short-lived verifier. The app issues its own signed session.
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: {
      flowType: "pkce", autoRefreshToken: false, detectSessionInUrl: false,
      storage: {
        getItem: k => k.endsWith("-code-verifier") ? jar.get(name)?.value ?? null : null,
        setItem: (k, value) => {
          if (k.endsWith("-code-verifier")) jar.set(name, value, {
            path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 600
          });
        },
        removeItem: k => {
          if (k.endsWith("-code-verifier")) jar.set(name, "", {
            path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 0
          });
        }
      }
    }
  });
}

export function googleAdmin(user: Pick<SupabaseUser, "email" | "email_confirmed_at" | "identities">) {
  const email = user.email?.trim().toLowerCase();
  if (!email || !user.email_confirmed_at || !user.identities?.some(identity =>
    identity.provider === "google" && identity.identity_data?.email_verified === true &&
    identity.identity_data?.email?.toLowerCase() === email
  )) return null;
  return getState().users.find(u => u.role === "admin" && u.isAdmin && u.email?.toLowerCase() === email) ?? null;
}
