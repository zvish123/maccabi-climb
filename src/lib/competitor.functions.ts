import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { CATEGORIES } from "./competition";
import { loadMyData, loginCompetitor, registerCompetitor } from "./competitor.server";

const nameSchema = z.string().trim().min(1).max(50);

export const competitorLogin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ nationalId: z.string().max(20) }).parse(d))
  .handler(async ({ data }) => loginCompetitor(data.nationalId));

export const competitorRegister = createServerFn({ method: "POST" })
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
  .handler(async ({ data }) => registerCompetitor(data));

export const getMyData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadMyData(context.supabase, context.userId));
