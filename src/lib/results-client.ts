// Browser-side writes of results. The database decides whether the write is allowed.
import { supabase } from "@/integrations/supabase/client";

import type { ResultType } from "./competition";

export type SaveErrorKind = "not_allowed" | "network" | "other";

export class SaveError extends Error {
  constructor(public kind: SaveErrorKind) {
    super(kind);
  }
}

function classify(error: { code?: string; message?: string } | null): SaveErrorKind {
  if (!error) return "other";
  if (error.code === "42501") return "not_allowed";
  if (!error.code || /fetch|network|load failed/i.test(error.message ?? "")) return "network";
  return "other";
}

export interface ResultInput {
  competitorId: string;
  routeNumber: number;
  resultType: ResultType;
  attempts: number;
}

/** One row per competitor and route: sending again updates the same row. */
export async function saveResult(input: ResultInput): Promise<void> {
  let response;
  try {
    response = await supabase
      .from("results")
      .upsert(
        {
          competitor_id: input.competitorId,
          route_number: input.routeNumber,
          result_type: input.resultType,
          attempts: input.attempts,
        },
        { onConflict: "competitor_id,route_number" },
      )
      .select("id");
  } catch {
    throw new SaveError("network");
  }
  if (response.error) throw new SaveError(classify(response.error));
  if (response.data.length === 0) throw new SaveError("not_allowed");
}

export async function deleteResult(competitorId: string, routeNumber: number): Promise<void> {
  let response;
  try {
    response = await supabase
      .from("results")
      .delete()
      .eq("competitor_id", competitorId)
      .eq("route_number", routeNumber)
      .select("id");
  } catch {
    throw new SaveError("network");
  }
  if (response.error) throw new SaveError(classify(response.error));
  if (response.data.length === 0) throw new SaveError("not_allowed");
}

/** Retries only when the request never reached the server (weak reception in the hall). */
export function retryOnNetwork(failureCount: number, error: unknown): boolean {
  return error instanceof SaveError && error.kind === "network" && failureCount < 2;
}
