import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";

export const LEADERBOARD_KEY = ["leaderboard"] as const;
export const COMPETITORS_KEY = ["competitors"] as const;
export const DETAIL_KEY = ["competitor-detail"] as const;

/** Refreshes the operator's tables when any competitor or result changes, without a reload. */
export function useOperatorRealtime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: LEADERBOARD_KEY });
        queryClient.invalidateQueries({ queryKey: COMPETITORS_KEY });
        queryClient.invalidateQueries({ queryKey: DETAIL_KEY });
      }, 300);
    };

    const channel = supabase
      .channel(`operator-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "results" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "competitors" }, refresh)
      .subscribe((status) => {
        // Changes made while the connection was down are not replayed.
        if (status === "SUBSCRIBED") refresh();
      });

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
