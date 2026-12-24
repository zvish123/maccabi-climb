import { describe, expect, it } from "vitest";

import {
  CATEGORIES,
  MASTERS_CATEGORIES,
  OTHER_CATEGORIES,
  categoryCompetitionStatus,
} from "@/lib/competition";

const now = new Date("2026-12-24T12:00:00Z");
const opens = "2026-12-24T10:00:00Z";
const closes = "2026-12-24T13:00:00Z";

describe("competition stages", () => {
  it("opens stage 1 only to Masters women and Masters men", () => {
    for (const category of CATEGORIES) {
      expect(categoryCompetitionStatus(opens, closes, category, MASTERS_CATEGORIES, now)).toBe(
        category === "masters_women" || category === "masters_men" ? "open" : "closed",
      );
    }
  });

  it("closes both Masters categories when stage 2 opens the six other categories", () => {
    for (const category of CATEGORIES) {
      expect(categoryCompetitionStatus(opens, closes, category, OTHER_CATEGORIES, now)).toBe(
        category === "masters_women" || category === "masters_men" ? "closed" : "open",
      );
    }
  });

  it("closes all selected categories after the closing time", () => {
    for (const category of CATEGORIES) {
      expect(categoryCompetitionStatus(opens, now.toISOString(), category, CATEGORIES, now)).toBe(
        "closed",
      );
    }
  });

  it("does not open selected categories before the scheduled start", () => {
    expect(categoryCompetitionStatus(closes, null, "masters_women", MASTERS_CATEGORIES, now)).toBe(
      "not_open",
    );
  });

  it("opens only individually selected categories", () => {
    expect(categoryCompetitionStatus(opens, null, "u30_women", ["u30_women"], now)).toBe("open");
    expect(categoryCompetitionStatus(opens, null, "u30_men", ["u30_women"], now)).toBe("closed");
  });

  it("denies result entry without an active category or competitor", () => {
    expect(categoryCompetitionStatus(opens, null, "masters_women", [], now)).toBe("closed");
    expect(categoryCompetitionStatus(opens, null, null, CATEGORIES, now)).toBe("closed");
  });
});
