import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { competitorCredentials } from "./auth.server";
import {
  ALL_CATEGORIES,
  categoriesIn,
  isValidNationalId,
  normalizeNationalId,
  type AnyCategory,
  type Category,
  type ResultType,
} from "./competition";
import { createCompetitorAccount } from "./competitor.server";
import { pointsFor, rank, summarize, type ScoredResult } from "./scoring.server";

type Db = SupabaseClient<Database>;
const PAGE = 1000;

export async function assertOperator(supabase: Db): Promise<void> {
  const { data, error } = await supabase.rpc("is_operator");
  if (error || data !== true) throw new Error("Forbidden");
}

async function allCompetitors(supabase: Db) {
  const rows: Database["public"]["Tables"]["competitors"]["Row"][] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("competitors")
      .select("*")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error("Loading competitors failed");
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows;
}

async function allResults(supabase: Db) {
  const rows: Pick<
    Database["public"]["Tables"]["results"]["Row"],
    "id" | "competitor_id" | "route_number" | "result_type" | "attempts"
  >[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("results")
      .select("id, competitor_id, route_number, result_type, attempts")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error("Loading results failed");
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows;
}

async function routePoints(supabase: Db) {
  const { data, error } = await supabase.from("routes").select("*").order("route_number");
  if (error) throw new Error("Loading routes failed");
  return data;
}

export interface CountedCell {
  routeNumber: number;
  grade: string;
  color: string;
  points: number;
  attempts: number;
  resultType: ResultType;
}
export interface LeaderboardRow {
  competitorId: string;
  fullName: string;
  category: Category;
  rank: number | null;
  counted: CountedCell[];
  totalPoints: number;
  totalAttempts: number;
  resultCount: number;
}
export interface Leaderboard {
  category: AnyCategory;
  rows: LeaderboardRow[];
}

export async function loadLeaderboards(
  supabase: Db,
  categories: readonly AnyCategory[],
): Promise<Leaderboard[]> {
  await assertOperator(supabase);
  const [competitors, results, routes] = await Promise.all([
    allCompetitors(supabase),
    allResults(supabase),
    routePoints(supabase),
  ]);
  const routeByNumber = new Map(routes.map((r) => [r.route_number, r]));

  const scoredByCompetitor = new Map<string, ScoredResult[]>();
  for (const row of results) {
    const route = routeByNumber.get(row.route_number);
    if (!route) continue;
    const list = scoredByCompetitor.get(row.competitor_id) ?? [];
    list.push({
      routeNumber: row.route_number,
      resultType: row.result_type,
      attempts: row.attempts,
      points: pointsFor(row.result_type, {
        topPoints: route.top_points,
        zonePoints: route.zone_points,
      }),
    });
    scoredByCompetitor.set(row.competitor_id, list);
  }

  const summaries = competitors.map((c) => {
    const summary = summarize(scoredByCompetitor.get(c.id) ?? []);
    return {
      competitorId: c.id,
      fullName: `${c.first_name} ${c.last_name}`,
      category: c.category,
      counted: summary.counted.map((r) => {
        const route = routeByNumber.get(r.routeNumber);
        return {
          routeNumber: r.routeNumber,
          grade: route?.grade ?? "",
          color: route?.color ?? "",
          points: r.points,
          attempts: r.attempts,
          resultType: r.resultType,
        };
      }),
      totalPoints: summary.totalPoints,
      totalAttempts: summary.totalAttempts,
      resultCount: summary.ordered.length,
    };
  });

  return categories.map((category) => {
    const members = categoriesIn(category);
    const rows = rank(summaries.filter((s) => members.includes(s.category))).sort((a, b) => {
      if (a.rank === null || b.rank === null) {
        if (a.rank === b.rank) return a.fullName.localeCompare(b.fullName, "he");
        return a.rank === null ? 1 : -1;
      }
      return a.rank - b.rank || a.fullName.localeCompare(b.fullName, "he");
    });
    return { category, rows };
  });
}

export async function loadAllLeaderboards(supabase: Db): Promise<Leaderboard[]> {
  return loadLeaderboards(supabase, ALL_CATEGORIES);
}

export interface CompetitorListItem {
  id: string;
  firstName: string;
  lastName: string;
  category: Category;
  idLast4: string;
  resultCount: number;
}

export async function listCompetitors(supabase: Db, search: string): Promise<CompetitorListItem[]> {
  await assertOperator(supabase);
  const [competitors, results] = await Promise.all([allCompetitors(supabase), allResults(supabase)]);
  const counts = new Map<string, number>();
  for (const r of results) counts.set(r.competitor_id, (counts.get(r.competitor_id) ?? 0) + 1);

  const term = search.trim().toLowerCase();
  let exactId: string | null = null;
  if (/^\d{5,9}$/.test(term)) {
    const normalized = normalizeNationalId(term);
    if (normalized) {
      const { data } = await supabaseAdmin
        .from("competitor_identities")
        .select("competitor_id")
        .eq("national_id", normalized)
        .maybeSingle();
      exactId = data?.competitor_id ?? null;
    }
  }

  return competitors
    .filter((c) => {
      if (!term) return true;
      if (c.id === exactId) return true;
      const name = `${c.first_name} ${c.last_name}`.toLowerCase();
      return name.includes(term) || c.id_last4 === term;
    })
    .sort((a, b) =>
      `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`, "he"),
    )
    .map((c) => ({
      id: c.id,
      firstName: c.first_name,
      lastName: c.last_name,
      category: c.category,
      idLast4: c.id_last4,
      resultCount: counts.get(c.id) ?? 0,
    }));
}

export interface DetailRoute {
  routeNumber: number;
  grade: string;
  color: string;
  topPoints: number;
  zonePoints: number;
}
export interface DetailResult {
  id: string;
  routeNumber: number;
  grade: string;
  color: string;
  resultType: ResultType;
  attempts: number;
  points: number;
  counted: boolean;
}
export interface CompetitorDetail {
  id: string;
  firstName: string;
  lastName: string;
  category: Category;
  idLast4: string;
  results: DetailResult[];
  totalPoints: number;
  totalAttempts: number;
  routes: DetailRoute[];
}

export async function loadCompetitorDetail(supabase: Db, id: string): Promise<CompetitorDetail | null> {
  await assertOperator(supabase);
  const [competitorRes, resultsRes, routes] = await Promise.all([
    supabase.from("competitors").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("results")
      .select("id, route_number, result_type, attempts")
      .eq("competitor_id", id),
    routePoints(supabase),
  ]);
  if (competitorRes.error || resultsRes.error) throw new Error("Loading failed");
  const c = competitorRes.data;
  if (!c) return null;

  const routeByNumber = new Map(routes.map((r) => [r.route_number, r]));
  const idByRoute = new Map(resultsRes.data.map((r) => [r.route_number, r.id]));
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
  const counted = new Set(summary.counted.map((r) => r.routeNumber));

  return {
    id: c.id,
    firstName: c.first_name,
    lastName: c.last_name,
    category: c.category,
    idLast4: c.id_last4,
    results: summary.ordered.map((r) => {
      const route = routeByNumber.get(r.routeNumber);
      return {
        id: idByRoute.get(r.routeNumber) ?? "",
        routeNumber: r.routeNumber,
        grade: route?.grade ?? "",
        color: route?.color ?? "",
        resultType: r.resultType,
        attempts: r.attempts,
        points: r.points,
        counted: counted.has(r.routeNumber),
      };
    }),
    totalPoints: summary.totalPoints,
    totalAttempts: summary.totalAttempts,
    routes: routes.map((r) => ({
      routeNumber: r.route_number,
      grade: r.grade,
      color: r.color,
      topPoints: r.top_points,
      zonePoints: r.zone_points,
    })),
  };
}

export type SaveCompetitorResult = { status: "ok"; id: string } | { status: "invalid_id" } | { status: "id_taken" };

export async function operatorCreateCompetitor(
  supabase: Db,
  userId: string,
  input: { nationalId: string; firstName: string; lastName: string; category: Category },
): Promise<SaveCompetitorResult> {
  await assertOperator(supabase);
  const nationalId = normalizeNationalId(input.nationalId);
  if (!nationalId || !isValidNationalId(nationalId)) return { status: "invalid_id" };
  try {
    const id = await createCompetitorAccount({ ...input, nationalId }, { type: "admin", userId });
    return { status: "ok", id };
  } catch (error) {
    if (error instanceof Error && error.message === "ID_TAKEN") return { status: "id_taken" };
    throw error;
  }
}

export async function operatorUpdateCompetitor(
  supabase: Db,
  input: {
    id: string;
    firstName: string;
    lastName: string;
    category: Category;
    /** Empty keeps the current ID number. */
    nationalId: string;
  },
): Promise<SaveCompetitorResult> {
  await assertOperator(supabase);
  const current = await supabaseAdmin
    .from("competitor_identities")
    .select("national_id")
    .eq("competitor_id", input.id)
    .maybeSingle();
  if (current.error || !current.data) throw new Error("Competitor not found");

  let nationalId = current.data.national_id;
  if (input.nationalId.trim() !== "") {
    const normalized = normalizeNationalId(input.nationalId);
    if (!normalized || !isValidNationalId(normalized)) return { status: "invalid_id" };
    nationalId = normalized;
  }

  if (nationalId !== current.data.national_id) {
    const taken = await supabaseAdmin
      .from("competitor_identities")
      .select("competitor_id")
      .eq("national_id", nationalId)
      .maybeSingle();
    if (taken.data) return { status: "id_taken" };
    const { email, password } = competitorCredentials(nationalId);
    const updated = await supabaseAdmin.auth.admin.updateUserById(input.id, {
      email,
      password,
      email_confirm: true,
    });
    if (updated.error) throw new Error("Updating the account failed");
  }

  const { error } = await supabaseAdmin.rpc("srv_update_competitor", {
    _id: input.id,
    _first_name: input.firstName,
    _last_name: input.lastName,
    _category: input.category,
    _national_id: nationalId,
  });
  if (error) {
    if (error.code === "23505") return { status: "id_taken" };
    throw new Error("Saving failed");
  }
  return { status: "ok", id: input.id };
}

export async function operatorDeleteCompetitor(supabase: Db, id: string): Promise<void> {
  await assertOperator(supabase);
  const { error } = await supabaseAdmin.rpc("srv_delete_competitor", { _id: id });
  if (error) throw new Error("Deleting failed");
  await supabaseAdmin.auth.admin.deleteUser(id);
}
