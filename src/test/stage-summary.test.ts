import { describe, expect, it } from "vitest";

import { ALL_CATEGORIES, categoriesIn, type Category } from "@/lib/competition";
import type { Leaderboard } from "@/lib/operator.server";
import { rank } from "@/lib/scoring.server";
import { buildStageSummaries } from "@/lib/stage-summary.server";

const person = (fullName: string, category: Category, points: number) => ({
  competitorId: fullName,
  fullName,
  category,
  counted:
    points === 0
      ? []
      : [
          {
            routeNumber: 1,
            grade: "6a",
            color: "כחול",
            points,
            attempts: 1,
            resultType: "top" as const,
          },
        ],
  totalPoints: points,
  totalAttempts: points === 0 ? 0 : 1,
  resultCount: points === 0 ? 0 : 1,
});

const people = [
  person("מאסטרס א", "masters_women", 50),
  person("מאסטרס ב", "masters_men", 0),
  person("צעירה", "u30_women", 40),
  person("ותיקה", "seniors_women", 60),
  person("רביעית", "u30_women", 10),
  person("שלישית", "u30_women", 20),
  person("תיקו", "u30_women", 40),
];
const boards: Leaderboard[] = ALL_CATEGORIES.map((category) => ({
  category,
  rows: rank(people.filter((p) => categoriesIn(category).includes(p.category))),
}));

function stages() {
  const [masters, others] = buildStageSummaries(boards);
  if (!masters || !others) throw new Error("missing stage");
  return { masters, others };
}

describe("stage summaries", () => {
  it("keeps Masters and the other categories in separate stages", () => {
    const { masters, others } = stages();
    expect(masters.categories.map((c) => c.category)).toEqual(["masters_women", "masters_men"]);
    expect(others.categories.some((c) => c.category.startsWith("masters"))).toBe(false);
  });

  it("counts each competitor once, and as a participant only with a result", () => {
    const { masters, others } = stages();
    expect([masters.participants, masters.registered]).toEqual([1, 2]);
    // The union categories repeat these five competitors and must not inflate the count.
    expect([others.participants, others.registered]).toEqual([5, 5]);
  });

  it("lists places 1 to 3 as leaders, including shared places", () => {
    const { others } = stages();
    const u30 = others.categories.find((c) => c.category === "u30_women");
    expect(u30?.leaders.map((l) => [l.fullName, l.rank])).toEqual([
      ["צעירה", 1],
      ["תיקו", 1],
      ["שלישית", 3],
    ]);
    const general = others.categories.find((c) => c.category === "general_women");
    expect(general?.leaders[0]?.fullName).toBe("ותיקה");
  });
});
