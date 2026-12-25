import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { CATEGORIES, STAGES, UNION_CATEGORIES } from "./competition";
import {
  listCompetitors,
  loadAllLeaderboards,
  loadCompetitorDetail,
  loadLeaderboards,
  operatorCreateCompetitor,
  operatorDeleteCompetitor,
  operatorUpdateCompetitor,
} from "./operator.server";
import { loadStageSummaries, writeStageText } from "./stage-summary.server";

const nameSchema = z.string().trim().min(1).max(50);

export const getLeaderboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ category: z.enum([...CATEGORIES, ...UNION_CATEGORIES]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const [board] = await loadLeaderboards(context.supabase, [data.category]);
    if (!board) throw new Error("Unknown category");
    return board;
  });

export const getAllLeaderboards = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadAllLeaderboards(context.supabase));

export const getStageSummaries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadStageSummaries(context.supabase));

export const generateStageText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ stage: z.enum(STAGES) }).parse(d))
  .handler(async ({ data, context }) => writeStageText(context.supabase, data.stage));

export const getCompetitors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ search: z.string().max(100) }).parse(d))
  .handler(async ({ data, context }) => listCompetitors(context.supabase, data.search));

export const getCompetitorDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => loadCompetitorDetail(context.supabase, data.id));

export const createCompetitor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        nationalId: z.string().max(20),
        firstName: nameSchema,
        lastName: nameSchema,
        category: z.enum(CATEGORIES),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) =>
    operatorCreateCompetitor(context.supabase, context.userId, data),
  );

export const updateCompetitor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        nationalId: z.string().max(20),
        firstName: nameSchema,
        lastName: nameSchema,
        category: z.enum(CATEGORIES),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => operatorUpdateCompetitor(context.supabase, data));

export const deleteCompetitor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await operatorDeleteCompetitor(context.supabase, data.id);
    return { ok: true };
  });
