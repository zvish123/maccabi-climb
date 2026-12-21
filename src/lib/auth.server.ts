// Server-only sign-in helpers shared by competitor and operator login.
import { createHmac } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";

import type { Database } from "@/integrations/supabase/types";

export interface SessionTokens {
  access_token: string;
  refresh_token: string;
}

export function clientIp(): string {
  return (
    getRequestHeader("cf-connecting-ip") ??
    getRequestIP({ xForwardedFor: true }) ??
    "unknown"
  );
}

export function requestOrigin(): string | null {
  const origin = getRequestHeader("origin");
  if (origin && /^https?:\/\//.test(origin)) return origin;
  return null;
}

/**
 * A competitor's account email and password are derived from the ID number with a key that
 * exists only on the server, so nobody can sign in directly and skip the attempt limit.
 */
export function competitorCredentials(nationalId: string): { email: string; password: string } {
  const secret = process.env["COMPETITOR_AUTH_SECRET"];
  if (!secret) throw new Error("COMPETITOR_AUTH_SECRET is not set");
  const mac = (label: string) =>
    createHmac("sha256", secret).update(`${label}:${nationalId}`).digest("hex");
  return {
    email: `c-${mac("email").slice(0, 32)}@competitors.maccabi-climb.invalid`,
    password: mac("password"),
  };
}

/** A short-lived publishable client that never stores a session. */
export function publicAuthClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Backend connection is not configured");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export async function signInForTokens(
  email: string,
  password: string,
): Promise<(SessionTokens & { userId: string }) | null> {
  const { data, error } = await publicAuthClient().auth.signInWithPassword({ email, password });
  if (error || !data.session) return null;
  return {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    userId: data.session.user.id,
  };
}
