import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  completeOperatorSetup,
  loginOperator,
  resetOperatorPassword,
  sendOperatorResetLink,
} from "./operator-auth.server";

export const operatorLogin = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ username: z.string().max(100), password: z.string().max(200) }).parse(d),
  )
  .handler(async ({ data }) => loginOperator(data.username, data.password));

export const operatorCompleteSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({ password: z.string().min(10).max(200), email: z.string().trim().email().max(255) })
      .parse(d),
  )
  .handler(async ({ data, context }) =>
    completeOperatorSetup(context.supabase, context.userId, data.password, data.email),
  );

export const operatorResetPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ password: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    await resetOperatorPassword(context.supabase, context.userId, data.password);
    return { ok: true };
  });

export const operatorRequestReset = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().email().max(255) }).parse(d))
  .handler(async ({ data }) => {
    await sendOperatorResetLink(data.email);
    return { ok: true };
  });
