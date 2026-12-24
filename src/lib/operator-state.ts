import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export const SETTINGS_KEY = ["competition-settings"] as const;

/** Whether the signed-in user is the operator and still has to replace the initial password. */
export const operatorStateOptions = (userId: string) =>
  queryOptions({
    queryKey: ["operator-state", userId] as const,
    staleTime: 30_000,
    queryFn: async () => {
      const [roles, account] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", userId),
        supabase.from("admin_account").select("must_change_password").maybeSingle(),
      ]);
      if (roles.error) throw roles.error;
      const isAdmin = roles.data.some((r) => r.role === "admin");
      return { isAdmin, mustChange: isAdmin && (account.data?.must_change_password ?? true) };
    },
  });

export const settingsOptions = queryOptions({
  queryKey: SETTINGS_KEY,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("competition_settings")
      .select("opens_at, closes_at, active_categories")
      .maybeSingle();
    if (error) throw error;
    return {
      opensAt: data?.opens_at ?? null,
      closesAt: data?.closes_at ?? null,
      activeCategories: data?.active_categories ?? [],
    };
  },
  refetchInterval: 30_000,
});
