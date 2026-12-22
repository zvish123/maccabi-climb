import { describe, expect, it } from "vitest";

import { isValidNationalId, normalizeNationalId, competitionStatus } from "@/lib/competition";
import { rank, summarize, type ScoredResult } from "@/lib/scoring.server";

const r = (routeNumber: number, points: number, attempts: number): ScoredResult => ({
  routeNumber,
  resultType: "top",
  attempts,
  points,
});

describe("best-4 scoring", () => {
  it("sums everything when a competitor has fewer than 4 routes", () => {
    const s = summarize([r(1, 8, 2), r(2, 30, 3)]);
    expect(s.counted.map((x) => x.routeNumber)).toEqual([2, 1]);
    expect(s.totalPoints).toBe(38);
    expect(s.totalAttempts).toBe(5);
  });

  it("counts only the best 4 when a competitor has more than 4 routes", () => {
    const s = summarize([r(1, 8, 1), r(2, 30, 2), r(3, 18, 1), r(4, 12, 4), r(5, 26, 3), r(10, 6, 1)]);
    expect(s.counted.map((x) => x.routeNumber)).toEqual([2, 5, 3, 4]);
    expect(s.totalPoints).toBe(30 + 26 + 18 + 12);
    expect(s.totalAttempts).toBe(2 + 3 + 1 + 4);
  });

  it("takes the route with fewer attempts when two routes tie on points for 4th place", () => {
    // Routes 4 and 13 are both worth 12; route 13 took fewer attempts so it is the 4th counted.
    const s = summarize([r(2, 30, 1), r(5, 26, 1), r(3, 18, 1), r(4, 12, 5), r(13, 12, 2)]);
    expect(s.counted.map((x) => x.routeNumber)).toEqual([2, 5, 3, 13]);
    expect(s.totalPoints).toBe(86);
    expect(s.totalAttempts).toBe(5);
  });

  it("returns zero totals with no results", () => {
    const s = summarize([]);
    expect(s.totalPoints).toBe(0);
    expect(s.totalAttempts).toBe(0);
    expect(s.counted).toEqual([]);
  });
});

describe("ranking", () => {
  const entry = (id: string, totalPoints: number, totalAttempts: number, resultCount = 4) => ({
    id,
    totalPoints,
    totalAttempts,
    resultCount,
    counted: [],
  });

  it("ranks by points, then by fewer attempts", () => {
    const ranked = rank([entry("a", 80, 9), entry("b", 90, 12), entry("c", 80, 6)]);
    expect(ranked.map((x) => [x.id, x.rank])).toEqual([
      ["b", 1],
      ["c", 2],
      ["a", 3],
    ]);
  });

  it("shares a place on a full tie and skips the next place (1, 1, 3)", () => {
    const ranked = rank([entry("a", 90, 7), entry("b", 90, 7), entry("c", 70, 4), entry("d", 70, 4), entry("e", 10, 1)]);
    expect(ranked.map((x) => x.rank)).toEqual([1, 1, 3, 3, 5]);
  });

  it("puts competitors without results last, with no place", () => {
    const ranked = rank([entry("none", 0, 0, 0), entry("a", 4, 1, 1)]);
    expect(ranked.map((x) => [x.id, x.rank])).toEqual([
      ["a", 1],
      ["none", null],
    ]);
  });
});

describe("tie-break by counted routes", () => {
  // [route, points, attempts], with the points of the route table.
  const competitor = (id: string, rows: [number, number, number][]) => {
    const s = summarize(rows.map(([route, points, attempts]) => r(route, points, attempts)));
    return {
      id,
      totalPoints: s.totalPoints,
      totalAttempts: s.totalAttempts,
      resultCount: s.ordered.length,
      counted: s.counted,
    };
  };

  it("decides by the points of the first route", () => {
    // A: 27 Top (77) in 2, 25 Top (58), 10 Top (15), 2 Top (6).
    const a = competitor("a", [[27, 77, 2], [25, 58, 1], [10, 15, 1], [2, 6, 1]]);
    // B: 26 Top (67), 24 Top (50) in 2, 22 Zone (24), 11 Top (15).
    const b = competitor("b", [[26, 67, 1], [24, 50, 2], [22, 24, 1], [11, 15, 1]]);
    expect([a.totalPoints, a.totalAttempts]).toEqual([156, 5]);
    expect([b.totalPoints, b.totalAttempts]).toEqual([156, 5]);
    expect(rank([b, a]).map((x) => [x.id, x.rank])).toEqual([
      ["a", 1],
      ["b", 2],
    ]);
  });

  it("decides by the attempts of the second route", () => {
    const a = competitor("a", [[27, 77, 1], [25, 58, 2], [10, 15, 1], [2, 6, 1]]);
    const b = competitor("b", [[27, 77, 1], [25, 58, 1], [11, 15, 2], [3, 6, 1]]);
    expect([a.totalPoints, a.totalAttempts]).toEqual([156, 5]);
    expect([b.totalPoints, b.totalAttempts]).toEqual([156, 5]);
    expect(rank([a, b]).map((x) => [x.id, x.rank])).toEqual([
      ["b", 1],
      ["a", 2],
    ]);
  });

  it("shares a place when all four routes are identical", () => {
    const rows: [number, number, number][] = [[27, 77, 1], [25, 58, 2], [10, 15, 1], [2, 6, 1]];
    const ranked = rank([competitor("a", rows), competitor("b", rows), competitor("c", [[1, 4, 1]])]);
    expect(ranked.map((x) => [x.id, x.rank])).toEqual([
      ["a", 1],
      ["b", 1],
      ["c", 3],
    ]);
  });
});

describe("national ID check digit", () => {
  it("accepts valid numbers, including ones that need leading zeros", () => {
    expect(isValidNationalId("123456782")).toBe(true);
    expect(isValidNationalId("000000018")).toBe(true);
    expect(isValidNationalId("18")).toBe(true);
    expect(normalizeNationalId("18")).toBe("000000018");
  });

  it("rejects a wrong check digit and non-numbers", () => {
    expect(isValidNationalId("123456789")).toBe(false);
    expect(isValidNationalId("12345678a")).toBe(false);
    expect(isValidNationalId("1234567890")).toBe(false);
    expect(isValidNationalId("")).toBe(false);
  });
});

describe("competition status", () => {
  const now = new Date("2026-06-01T10:00:00Z");
  it("is not open before the opening time or with no opening time", () => {
    expect(competitionStatus(null, null, now)).toBe("not_open");
    expect(competitionStatus("2026-06-01T11:00:00Z", null, now)).toBe("not_open");
  });
  it("is open between opening and closing", () => {
    expect(competitionStatus("2026-06-01T09:00:00Z", "2026-06-01T12:00:00Z", now)).toBe("open");
    expect(competitionStatus("2026-06-01T09:00:00Z", null, now)).toBe("open");
  });
  it("is closed from the closing time on", () => {
    expect(competitionStatus("2026-06-01T09:00:00Z", "2026-06-01T10:00:00Z", now)).toBe("closed");
  });
});
