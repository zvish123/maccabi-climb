import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  clientIp,
  publicAuthClient,
  requestOrigin,
  signInForTokens,
  type SessionTokens,
} from "./auth.server";
import { createHmac } from "node:crypto";

import { MIN_OPERATOR_PASSWORD } from "./competition";

const OPERATOR_USERNAME = "admin";
/**
 * Accepted only until the operator replaces it at first login. The account itself is created
 * with an internal password, because the sign-in service refuses passwords this common.
 */
const INITIAL_PASSWORD = "12345678";

function internalInitialPassword(): string {
  const secret = process.env["COMPETITOR_AUTH_SECRET"];
  if (!secret) throw new Error("COMPETITOR_AUTH_SECRET is not set");
  return createHmac("sha256", secret).update("operator-initial").digest("hex");
}
const PLACEHOLDER_EMAIL = "operator@maccabi-climb.invalid";

export type OperatorLoginResult =
  | { status: "ok"; session: SessionTokens; mustChange: boolean }
  | { status: "invalid" }
  | { status: "locked"; seconds: number };

async function lockSeconds(key: string): Promise<number> {
  const { data, error } = await supabaseAdmin.rpc("srv_admin_lock_seconds", { _key: key });
  if (error) throw new Error("Lock check failed");
  return data ?? 0;
}

async function getOrCreateAccount() {
  const existing = await supabaseAdmin.from("admin_account").select("*").maybeSingle();
  if (existing.error) throw new Error("Account lookup failed");
  if (existing.data) return existing.data;

  const created = await supabaseAdmin.auth.admin.createUser({
    email: PLACEHOLDER_EMAIL,
    password: internalInitialPassword(),
    email_confirm: true,
  });
  if (!created.data.user) {
    const retry = await supabaseAdmin.from("admin_account").select("*").maybeSingle();
    if (retry.data) return retry.data;
    throw new Error("Operator account could not be created");
  }
  const userId = created.data.user.id;
  await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "admin" });
  const inserted = await supabaseAdmin
    .from("admin_account")
    .insert({ user_id: userId, must_change_password: true })
    .select("*")
    .single();
  if (inserted.error) throw new Error("Operator account could not be saved");
  return inserted.data;
}

export async function loginOperator(
  username: string,
  password: string,
): Promise<OperatorLoginResult> {
  const name = username.trim().toLowerCase();
  const key = `${name}|${clientIp()}`;

  const locked = await lockSeconds(key);
  if (locked > 0) return { status: "locked", seconds: locked };

  let tokens: Awaited<ReturnType<typeof signInForTokens>> = null;
  let mustChange = false;
  if (name === OPERATOR_USERNAME) {
    const account = await getOrCreateAccount();
    mustChange = account.must_change_password;
    if (!mustChange) {
      tokens = await signInForTokens(account.email ?? PLACEHOLDER_EMAIL, password);
    } else if (password === INITIAL_PASSWORD) {
      tokens = await signInForTokens(PLACEHOLDER_EMAIL, internalInitialPassword());
    }
  }

  if (!tokens) {
    await supabaseAdmin.rpc("srv_admin_login_failed", { _key: key });
    const nowLocked = await lockSeconds(key);
    return nowLocked > 0 ? { status: "locked", seconds: nowLocked } : { status: "invalid" };
  }

  await supabaseAdmin.rpc("srv_admin_login_ok", { _key: key });
  return {
    status: "ok",
    session: { access_token: tokens.access_token, refresh_token: tokens.refresh_token },
    mustChange,
  };
}

async function assertAdminRole(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Forbidden");
}

function assertPassword(password: string) {
  if (password.length < MIN_OPERATOR_PASSWORD || password === INITIAL_PASSWORD) {
    throw new Error("WEAK_PASSWORD");
  }
}

export type NewPasswordResult =
  | { status: "ok"; session: SessionTokens }
  | { status: "weak_password" };

export async function completeOperatorSetup(
  supabase: SupabaseClient<Database>,
  userId: string,
  password: string,
  email: string,
): Promise<NewPasswordResult> {
  await assertAdminRole(supabase, userId);
  assertPassword(password);
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    password,
    email,
    email_confirm: true,
  });
  if (error?.code === "weak_password") return { status: "weak_password" };
  if (error) throw new Error("Saving the new password failed");
  const saved = await supabaseAdmin
    .from("admin_account")
    .update({ must_change_password: false, email })
    .eq("user_id", userId);
  if (saved.error) throw new Error("Saving the account failed");
  const tokens = await signInForTokens(email, password);
  if (!tokens) throw new Error("Sign-in failed");
  return {
    status: "ok",
    session: { access_token: tokens.access_token, refresh_token: tokens.refresh_token },
  };
}

/** Sets a new password for the operator who arrived through the emailed one-time link. */
export async function resetOperatorPassword(
  supabase: SupabaseClient<Database>,
  userId: string,
  password: string,
): Promise<{ status: "ok" } | { status: "weak_password" }> {
  await assertAdminRole(supabase, userId);
  assertPassword(password);
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password });
  if (error?.code === "weak_password") return { status: "weak_password" };
  if (error) throw new Error("Saving the new password failed");
  return { status: "ok" };
}

/** Sends the reset link only when the address is the operator's; never says which case it was. */
export async function sendOperatorResetLink(email: string): Promise<void> {
  const { data } = await supabaseAdmin.from("admin_account").select("email").maybeSingle();
  const origin = requestOrigin();
  if (!data?.email || !origin) return;
  if (data.email.trim().toLowerCase() !== email.trim().toLowerCase()) return;
  const allowed = await supabaseAdmin.rpc("srv_rate_limit", {
    _kind: "operator_reset",
    _key: clientIp(),
    _max: 5,
    _window_seconds: 3600,
  });
  if (allowed.data !== true) return;
  const { error } = await publicAuthClient().auth.resetPasswordForEmail(data.email, {
    redirectTo: `${origin}/operator/reset-password`,
  });
  if (error) console.error("Operator reset email failed", error.message);
}
