// Scoring and ranking. Runs on the server only: the browser receives finished numbers.
import type { ResultType } from "./competition";

export const COUNTED_ROUTES = 4;

export interface ScoredResult {
  routeNumber: number;
  resultType: ResultType;
  attempts: number;
  points: number;
}

export interface Summary {
  /** All results, best first; the first `counted.length` are the ones that count. */
  ordered: ScoredResult[];
  counted: ScoredResult[];
  totalPoints: number;
  totalAttempts: number;
}

export function pointsFor(
  resultType: ResultType,
  route: { topPoints: number; zonePoints: number },
): number {
  return resultType === "top" ? route.topPoints : route.zonePoints;
}

/** Points descending, then attempts ascending; route number only keeps the order stable. */
function compareResults(a: ScoredResult, b: ScoredResult): number {
  return b.points - a.points || a.attempts - b.attempts || a.routeNumber - b.routeNumber;
}

export function summarize(results: readonly ScoredResult[]): Summary {
  const ordered = [...results].sort(compareResults);
  const counted = ordered.slice(0, COUNTED_ROUTES);
  return {
    ordered,
    counted,
    totalPoints: counted.reduce((sum, r) => sum + r.points, 0),
    totalAttempts: counted.reduce((sum, r) => sum + r.attempts, 0),
  };
}

export interface Rankable {
  totalPoints: number;
  totalAttempts: number;
  resultCount: number;
  /** The counted routes in the order `summarize` returns them (best first). */
  counted: readonly Pick<ScoredResult, "points" | "attempts">[];
}

/**
 * Tie-break between equal totals: compares the counted routes one by one, best first, by
 * points descending and then attempts ascending, and stops at the first that differs.
 * A missing route is worse than any result.
 */
function compareCounted(a: Rankable, b: Rankable): number {
  for (let i = 0; i < COUNTED_ROUTES; i++) {
    const ra = a.counted[i];
    const rb = b.counted[i];
    if (!ra && !rb) return 0;
    if (!ra) return 1;
    if (!rb) return -1;
    const diff = rb.points - ra.points || ra.attempts - rb.attempts;
    if (diff !== 0) return diff;
  }
  return 0;
}

function compareEntries(a: Rankable, b: Rankable): number {
  return (
    b.totalPoints - a.totalPoints || a.totalAttempts - b.totalAttempts || compareCounted(a, b)
  );
}

export type Ranked<T> = T & { rank: number | null };

/**
 * Orders by total points descending, then total attempts ascending, then route by route over
 * the counted routes. Competitors equal on all of these share a place and the next place
 * skips (1, 1, 3). Competitors without results come last with no place.
 */
export function rank<T extends Rankable>(entries: readonly T[]): Ranked<T>[] {
  const withResults = entries
    .filter((e) => e.resultCount > 0)
    .sort(compareEntries);
  const withoutResults = entries.filter((e) => e.resultCount === 0);

  const ranked: Ranked<T>[] = [];
  withResults.forEach((entry, index) => {
    const previous = ranked[index - 1];
    const tied = previous !== undefined && compareEntries(previous, entry) === 0;
    ranked.push({ ...entry, rank: tied ? previous.rank : index + 1 });
  });
  for (const entry of withoutResults) ranked.push({ ...entry, rank: null });
  return ranked;
}
