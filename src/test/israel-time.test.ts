import { describe, expect, it } from "vitest";

import { fromIsraelInput, toIsraelInput } from "@/lib/israel-time";

describe("Israel time for opening and closing", () => {
  it("reads a summer time as UTC+3", () => {
    expect(fromIsraelInput("2026-06-12T09:00")).toBe("2026-06-12T06:00:00.000Z");
  });
  it("reads a winter time as UTC+2", () => {
    expect(fromIsraelInput("2026-01-15T18:30")).toBe("2026-01-15T16:30:00.000Z");
  });
  it("shows a stored time back in Israel time", () => {
    expect(toIsraelInput("2026-06-12T06:00:00.000Z")).toBe("2026-06-12T09:00");
    expect(toIsraelInput(null)).toBe("");
  });
});
