import { describe, expect, it } from "vitest";

import { uniqueGradeScores } from "@/lib/competition";

describe("uniqueGradeScores", () => {
  it("shows each grade once, keeping route order and its Top and Zone points", () => {
    const routes = [
      { routeNumber: 2, grade: "6a", topPoints: 6, zonePoints: 4 },
      { routeNumber: 3, grade: "6a", topPoints: 6, zonePoints: 4 },
      { routeNumber: 4, grade: "6a+", topPoints: 8, zonePoints: 5 },
      { routeNumber: 5, grade: "6b", topPoints: 10, zonePoints: 7 },
      { routeNumber: 6, grade: "6b", topPoints: 10, zonePoints: 7 },
    ];

    expect(uniqueGradeScores(routes)).toEqual([
      { routeNumber: 2, grade: "6a", topPoints: 6, zonePoints: 4 },
      { routeNumber: 4, grade: "6a+", topPoints: 8, zonePoints: 5 },
      { routeNumber: 5, grade: "6b", topPoints: 10, zonePoints: 7 },
    ]);
  });
});
