import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { getMyData } from "@/lib/competitor.functions";

export const MY_DATA_KEY = ["my-data"] as const;

/** The signed-in competitor's routes, results and totals, as computed by the server. */
export function useMyData() {
  const fetchMyData = useServerFn(getMyData);
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: MY_DATA_KEY,
    queryFn: () => fetchMyData(),
    refetchInterval: 60_000,
  });

  // The operator has no competitor row; send them to their own screens.
  const noCompetitor = query.data !== undefined && query.data.competitor === null;
  useEffect(() => {
    if (noCompetitor) navigate({ to: "/admin", replace: true });
  }, [noCompetitor, navigate]);

  return query;
}
