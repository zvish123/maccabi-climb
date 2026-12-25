// Client-safe constants and helpers shared by the browser and the server.

export const CATEGORIES = [
  "masters_men",
  "masters_women",
  "u30_men",
  "u30_women",
  "u40_men",
  "u40_women",
  "seniors_men",
  "seniors_women",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const MASTERS_CATEGORIES: readonly Category[] = ["masters_women", "masters_men"];
export const OTHER_CATEGORIES: readonly Category[] = CATEGORIES.filter(
  (category) => !MASTERS_CATEGORIES.includes(category),
);

/** Mirrors the database category gate; called on the server for competitor DTOs. */
export function categoryCompetitionStatus(
  opensAt: string | null,
  closesAt: string | null,
  category: Category | null,
  activeCategories: readonly Category[],
  now: Date = new Date(),
): CompetitionStatus {
  const status = competitionStatus(opensAt, closesAt, now);
  if (status !== "open") return status;
  return category !== null && activeCategories.includes(category) ? "open" : "closed";
}

export const UNION_CATEGORIES = ["general_women", "general_men"] as const;
export type UnionCategory = (typeof UNION_CATEGORIES)[number];
export type AnyCategory = Category | UnionCategory;

export const CATEGORY_LABELS: Record<AnyCategory, string> = {
  masters_men: "מאסטרס גברים",
  masters_women: "מאסטרס נשים",
  u30_men: "U30 גברים",
  u30_women: "U30 נשים",
  u40_men: "U40 גברים",
  u40_women: "U40 נשים",
  seniors_men: "Seniors גברים",
  seniors_women: "Seniors נשים",
  general_women: "כללי נשים",
  general_men: "כללי גברים",
};

/** Registration categories that make up each union category (Masters are not included). */
export const UNION_MEMBERS: Record<UnionCategory, readonly Category[]> = {
  general_women: ["u30_women", "u40_women", "seniors_women"],
  general_men: ["u30_men", "u40_men", "seniors_men"],
};

export const ALL_CATEGORIES: readonly AnyCategory[] = [...CATEGORIES, ...UNION_CATEGORIES];

export const STAGES = ["masters", "others"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABELS: Record<Stage, string> = {
  masters: "שלב 1 — מאסטרס",
  others: "שלב 2 — שאר הקטגוריות",
};
/** Registration categories that compete in each stage. */
export const STAGE_CATEGORIES: Record<Stage, readonly Category[]> = {
  masters: MASTERS_CATEGORIES,
  others: OTHER_CATEGORIES,
};
/** Union categories ranked from each stage's competitors. */
export const STAGE_UNIONS: Record<Stage, readonly UnionCategory[]> = {
  masters: [],
  others: UNION_CATEGORIES,
};
export const DEFAULT_OPERATOR_CATEGORY: AnyCategory = "masters_women";

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}
export function isAnyCategory(value: unknown): value is AnyCategory {
  return typeof value === "string" && (ALL_CATEGORIES as readonly string[]).includes(value);
}
export function categoriesIn(category: AnyCategory): readonly Category[] {
  if (category === "general_women" || category === "general_men") return UNION_MEMBERS[category];
  return [category];
}

export type ResultType = "top" | "zone";
export const RESULT_LABELS: Record<ResultType, string> = { top: "Top", zone: "Zone" };

export interface GradeScore {
  grade: string;
  topPoints: number;
  zonePoints: number;
}

/** One row per grade, in route order; routes of the same grade carry the same points. */
export function uniqueGradeScores<T extends GradeScore>(routes: readonly T[]): T[] {
  const byGrade = new Map<string, T>();
  for (const route of routes) {
    if (!byGrade.has(route.grade)) byGrade.set(route.grade, route);
  }
  return Array.from(byGrade.values());
}

/** Hold colors as written in the routes table, mapped to a swatch color. */
const ROUTE_COLORS: Record<string, string> = {
  ירוק: "#2e9e4f",
  שחור: "#1a1a1a",
  צהוב: "#f4c20d",
  לבן: "#ffffff",
  אדום: "#d93025",
  כתום: "#f57c00",
  כחול: "#1a73e8",
  אפור: "#8a8f98",
};
export function routeSwatch(color: string): string {
  return ROUTE_COLORS[color] ?? "#8a8f98";
}

/** Keeps digits only and pads to 9 with leading zeros. Returns null when it cannot be an ID. */
export function normalizeNationalId(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "");
  if (!/^\d{1,9}$/.test(digits)) return null;
  return digits.padStart(9, "0");
}

/**
 * Israeli ID check digit: pad to 9 digits, multiply digits alternately by 1 and 2 from the
 * left, add the two digits of any product above 9, valid when the total divides by 10.
 */
export function isValidNationalId(raw: string): boolean {
  const id = normalizeNationalId(raw);
  if (!id || id === "000000000") return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const digit = Number(id[i]);
    const product = digit * (i % 2 === 0 ? 1 : 2);
    sum += product > 9 ? Math.floor(product / 10) + (product % 10) : product;
  }
  return sum % 10 === 0;
}

export type CompetitionStatus = "not_open" | "open" | "closed";
export const STATUS_LABELS: Record<CompetitionStatus, string> = {
  not_open: "טרם נפתחה",
  open: "פתוחה",
  closed: "סגורה",
};

export function competitionStatus(
  opensAt: string | null,
  closesAt: string | null,
  now: Date = new Date(),
): CompetitionStatus {
  if (!opensAt || now.getTime() < new Date(opensAt).getTime()) return "not_open";
  if (closesAt && now.getTime() >= new Date(closesAt).getTime()) return "closed";
  return "open";
}

export const MIN_OPERATOR_PASSWORD = 10;
