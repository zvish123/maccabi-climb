import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  clientIp,
  competitorCredentials,
  signInForTokens,
  type SessionTokens,
} from "./auth.server";
import {
  categoryCompetitionStatus,
  isValidNationalId,
  normalizeNationalId,
  type Category,
  type CompetitionStatus,
  type ResultType,
} from "./competition";
import { retryCompetitorSignIn } from "./competitor-login-retry";
import { pointsFor, summarize, type ScoredResult } from "./scoring.server";

/** Competitor login attempts allowed per minute from one IP address. */
const LOGIN_LIMIT_PER_MINUTE = 60;

export type CompetitorAuthResult =
  | { status: "ok"; session: SessionTokens }
  | { status: "not_registered" }
  | { status: "invalid_id" }
  | { status: "rate_limited" }
  | { status: "temporarily_unavailable" };

async function withinLoginLimit(): Promise<boolean> {
  const { data, error } = await supabaseAdmin.rpc("srv_rate_limit", {
    _kind: "competitor_login",
    _key: clientIp(),
    _max: LOGIN_LIMIT_PER_MINUTE,
    _window_seconds: 60,
  });
  if (error) throw new Error("Login limit check failed");
  return data === true;
}

async function findCompetitorId(nationalId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("competitor_identities")
    .select("competitor_id")
    .eq("national_id", nationalId)
    .maybeSingle();
  if (error) throw new Error("Lookup failed");
  return data?.competitor_id ?? null;
}

async function tokensFor(nationalId: string): Promise<SessionTokens | null> {
  const { email, password } = competitorCredentials(nationalId);
  const tokens = await retryCompetitorSignIn(() => signInForTokens(email, password));
  return tokens ? { access_token: tokens.access_token, refresh_token: tokens.refresh_token } : null;
}

export async function loginCompetitor(rawId: string): Promise<CompetitorAuthResult> {
  const nationalId = normalizeNationalId(rawId);
  if (!nationalId || !isValidNationalId(nationalId)) return { status: "invalid_id" };
  if (!(await withinLoginLimit())) return { status: "rate_limited" };
  if (!(await findCompetitorId(nationalId))) return { status: "not_registered" };
  const session = await tokensFor(nationalId);
  return session ? { status: "ok", session } : { status: "temporarily_unavailable" };
}

export interface NewCompetitor {
  nationalId: string;
  firstName: string;
  lastName: string;
  category: Category;
}

/**
 * Creates the account and the competitor rows. Returns the new competitor id.
 * Throws "ID_TAKEN" when the ID number already belongs to a competitor.
 */
export async function createCompetitorAccount(
  input: NewCompetitor,
  actor: { type: "competitor" } | { type: "admin"; userId: string },
): Promise<string> {
  if (await findCompetitorId(input.nationalId)) throw new Error("ID_TAKEN");
  const { email, password } = competitorCredentials(input.nationalId);

  let userId: string;
  const created = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.data.user) {
    userId = created.data.user.id;
  } else {
    // An account without a competitor row can remain from an interrupted registration.
    const existing = await signInForTokens(email, password);
    if (!existing) throw new Error("Account creation failed");
    userId = existing.userId;
  }

  const { error } = await supabaseAdmin.rpc("srv_create_competitor", {
    _id: userId,
    _first_name: input.firstName,
    _last_name: input.lastName,
    _category: input.category,
    _national_id: input.nationalId,
    _actor_type: actor.type,
    _actor_id: actor.type === "admin" ? actor.userId : userId,
  });
  if (error) {
    await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error.code === "23505") throw new Error("ID_TAKEN");
    throw new Error("Registration failed");
  }
  return userId;
}

export async function registerCompetitor(input: {
  nationalId: string;
  firstName: string;
  lastName: string;
  category: Category;
}): Promise<CompetitorAuthResult> {
  const nationalId = normalizeNationalId(input.nationalId);
  if (!nationalId || !isValidNationalId(nationalId)) return { status: "invalid_id" };
  if (!(await withinLoginLimit())) return { status: "rate_limited" };
  try {
    await createCompetitorAccount({ ...input, nationalId }, { type: "competitor" });
  } catch (error) {
    // Already registered: the ID alone signs them in, exactly like a returning login.
    if (!(error instanceof Error) || error.message !== "ID_TAKEN") throw error;
  }
  const session = await tokensFor(nationalId);
  return session ? { status: "ok", session } : { status: "temporarily_unavailable" };
}

export interface RouteDto {
  routeNumber: number;
  grade: string;
  color: string;
  topPoints: number;
  zonePoints: number;
}
export interface MyResultDto extends RouteDto {
  resultType: ResultType;
  attempts: number;
  points: number;
  counted: boolean;
}
export interface MyDataDto {
  competitor: { id: string; firstName: string; lastName: string; category: Category } | null;
  status: CompetitionStatus;
  routes: RouteDto[];
  results: MyResultDto[];
  totalPoints: number;
  totalAttempts: number;
}

export async function loadMyData(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<MyDataDto> {
  const [competitorRes, routesRes, resultsRes, settingsRes] = await Promise.all([
    supabase
      .from("competitors")
      .select("id, first_name, last_name, category")
      .eq("id", userId)
      .maybeSingle(),
    supabase.from("routes").select("*").order("route_number"),
    supabase
      .from("results")
      .select("route_number, result_type, attempts")
      .eq("competitor_id", userId),
    supabase
      .from("competition_settings")
      .select("opens_at, closes_at, active_categories")
      .maybeSingle(),
  ]);
  if (competitorRes.error || routesRes.error || resultsRes.error || settingsRes.error) {
    throw new Error("Loading failed");
  }

  const routes = routesRes.data;
  const routeByNumber = new Map(routes.map((r) => [r.route_number, r]));
  const scored: ScoredResult[] = [];
  for (const row of resultsRes.data) {
    const route = routeByNumber.get(row.route_number);
    if (!route) continue;
    scored.push({
      routeNumber: row.route_number,
      resultType: row.result_type,
      attempts: row.attempts,
      points: pointsFor(row.result_type, {
        topPoints: route.top_points,
        zonePoints: route.zone_points,
      }),
    });
  }
  const summary = summarize(scored);
  const countedRoutes = new Set(summary.counted.map((r) => r.routeNumber));
  const c = competitorRes.data;

  return {
    competitor: c
      ? { id: c.id, firstName: c.first_name, lastName: c.last_name, category: c.category }
      : null,
    status: categoryCompetitionStatus(
      settingsRes.data?.opens_at ?? null,
      settingsRes.data?.closes_at ?? null,
      c?.category ?? null,
      settingsRes.data?.active_categories ?? [],
    ),
    routes: routes.map((r) => ({
      routeNumber: r.route_number,
      grade: r.grade,
      color: r.color,
      topPoints: r.top_points,
      zonePoints: r.zone_points,
    })),
    results: summary.ordered.map((r) => {
      const route = routeByNumber.get(r.routeNumber);
      return {
        routeNumber: r.routeNumber,
        grade: route?.grade ?? "",
        color: route?.color ?? "",
        topPoints: route?.top_points ?? 0,
        zonePoints: route?.zone_points ?? 0,
        resultType: r.resultType,
        attempts: r.attempts,
        points: r.points,
        counted: countedRoutes.has(r.routeNumber),
      };
    }),
    totalPoints: summary.totalPoints,
    totalAttempts: summary.totalAttempts,
  };
}
