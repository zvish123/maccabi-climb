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
}

export type Ranked<T> = T & { rank: number | null };

/**
 * Orders by total points descending, then total attempts ascending. Equal points and attempts
 * share a place and the next place skips (1, 1, 3). Competitors without results come last
 * with no place.
 */
export function rank<T extends Rankable>(entries: readonly T[]): Ranked<T>[] {
  const withResults = entries
    .filter((e) => e.resultCount > 0)
    .sort((a, b) => b.totalPoints - a.totalPoints || a.totalAttempts - b.totalAttempts);
  const withoutResults = entries.filter((e) => e.resultCount === 0);

  const ranked: Ranked<T>[] = [];
  withResults.forEach((entry, index) => {
    const previous = ranked[index - 1];
    const tied =
      previous !== undefined &&
      previous.totalPoints === entry.totalPoints &&
      previous.totalAttempts === entry.totalAttempts;
    ranked.push({ ...entry, rank: tied ? previous.rank : index + 1 });
  });
  for (const entry of withoutResults) ranked.push({ ...entry, rank: null });
  return ranked;
}
