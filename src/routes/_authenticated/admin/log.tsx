import { useInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { FormError } from "@/components/competition/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { CATEGORY_LABELS, isCategory } from "@/lib/competition";
import { formatIsrael } from "@/lib/israel-time";

export const Route = createFileRoute("/_authenticated/admin/log")({
  head: () => ({
    meta: [
      { title: "יומן שינויים – מפעיל – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "כל יצירה, עדכון ומחיקה של מתחרים ותוצאות." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LogPage,
});

const PAGE_SIZE = 100;
const ACTIONS: Record<string, string> = { create: "יצירה", update: "עדכון", delete: "מחיקה" };

function describe(entity: string, value: Json | null): string {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return "–";
  if (entity === "result") {
    const type = value["result_type"] === "zone" ? "Zone" : "Top";
    return `${String(value["attempts"])} ניסיונות, ${type}`;
  }
  const category = value["category"];
  const label = isCategory(category) ? CATEGORY_LABELS[category] : "";
  return `${String(value["first_name"])} ${String(value["last_name"])}, ${label}, ת"ז ••••${String(value["id_last4"])}`;
}

function LogPage() {
  const [filterInput, setFilterInput] = useState("");
  const [filter, setFilter] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setFilter(filterInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [filterInput]);

  const query = useInfiniteQuery({
    queryKey: ["audit-log", filter],
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }) => {
      let request = supabase
        .from("audit_log")
        .select("*")
        .order("id", { ascending: false })
        .limit(PAGE_SIZE);
      if (pageParam !== null) request = request.lt("id", pageParam);
      if (filter) request = request.ilike("competitor_label", `%${filter.replace(/[%_\\]/g, "")}%`);
      const { data, error } = await request;
      if (error) throw error;
      return data;
    },
    getNextPageParam: (lastPage) =>
      lastPage.length === PAGE_SIZE ? (lastPage[lastPage.length - 1]?.id ?? null) : null,
  });

  const rows = query.data?.pages.flat() ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">יומן שינויים</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            הרישום אוטומטי. אי אפשר לערוך את היומן או למחוק ממנו.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="log-filter">סינון לפי מתחרה</Label>
          <Input
            id="log-filter"
            value={filterInput}
            onChange={(e) => setFilterInput(e.target.value)}
            placeholder="שם המתחרה או 4 ספרות אחרונות"
            className="w-64 bg-card"
          />
        </div>
      </div>

      {query.isError && <FormError>טעינת היומן נכשלה. רעננו את הדף.</FormError>}

      <div className="rounded-2xl border bg-card shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">זמן (שעון ישראל)</TableHead>
              <TableHead className="text-right">מי ביצע</TableHead>
              <TableHead className="text-right">פעולה</TableHead>
              <TableHead className="text-right">מתחרה</TableHead>
              <TableHead className="text-right">מסלול</TableHead>
              <TableHead className="text-right">ערך קודם</TableHead>
              <TableHead className="text-right">ערך חדש</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isPending && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  טוען…
                </TableCell>
              </TableRow>
            )}
            {query.isSuccess && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  {filter ? "אין רישומים שמתאימים לסינון." : "היומן ריק. שינויים יופיעו כאן."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell dir="ltr" className="whitespace-nowrap text-right">
                  {formatIsrael(row.created_at)}
                </TableCell>
                <TableCell className="font-semibold">{row.actor_label}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {ACTIONS[row.action] ?? row.action} {row.entity === "result" ? "תוצאה" : "מתחרה"}
                </TableCell>
                <TableCell>{row.competitor_label ?? "–"}</TableCell>
                <TableCell>{row.route_number ?? "–"}</TableCell>
                <TableCell className="text-muted-foreground">
                  {describe(row.entity, row.old_value)}
                </TableCell>
                <TableCell>{describe(row.entity, row.new_value)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {query.hasNextPage && (
        <Button variant="outline" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          {query.isFetchingNextPage ? "טוען…" : "טעינת רישומים נוספים"}
        </Button>
      )}
    </div>
  );
}
