import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "sonner";

import { FormError } from "@/components/competition/brand";
import { CompetitorDetailDialog } from "@/components/competition/competitor-detail-dialog";
import { RouteSwatch } from "@/components/competition/route-swatch";
import { StageSummaries } from "@/components/competition/stage-summaries";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { LEADERBOARD_KEY, useOperatorRealtime } from "@/hooks/use-operator-realtime";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  DEFAULT_OPERATOR_CATEGORY,
  UNION_CATEGORIES,
  isAnyCategory,
  type AnyCategory,
} from "@/lib/competition";
import { buildCsv, buildXlsx, downloadBlob } from "@/lib/export";
import { getAllLeaderboards, getLeaderboard } from "@/lib/operator.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: (search: Record<string, unknown>): { category?: AnyCategory } => {
    const category = search["category"];
    return isAnyCategory(category) ? { category } : {};
  },
  head: () => ({
    meta: [
      { title: "טבלת תוצאות – מפעיל – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "דירוג המתחרים לפי קטגוריה, מתעדכן בזמן אמת." },
      { property: "og:title", content: "טבלת תוצאות וסיכום שלבים – אליפות מכבי הפתוחה 2026" },
      { property: "og:description", content: "דירוג לפי קטגוריה וסיכום לכל שלב." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResultsTablePage,
});

type ExportKind = "xlsx" | "csv";

function ResultsTablePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const category = search.category ?? DEFAULT_OPERATOR_CATEGORY;
  const fetchBoard = useServerFn(getLeaderboard);
  const fetchAllBoards = useServerFn(getAllLeaderboards);
  const [openCompetitor, setOpenCompetitor] = useState<string | null>(null);

  useOperatorRealtime();

  const query = useQuery({
    queryKey: [...LEADERBOARD_KEY, category],
    queryFn: () => fetchBoard({ data: { category } }),
  });

  const exportMutation = useMutation({
    mutationFn: async ({ kind, all }: { kind: ExportKind; all: boolean }) => {
      const boards = all ? await fetchAllBoards() : [await fetchBoard({ data: { category } })];
      const blob = kind === "xlsx" ? await buildXlsx(boards) : buildCsv(boards);
      const name = all ? "כל-הקטגוריות" : CATEGORY_LABELS[category].replace(/\s+/g, "-");
      downloadBlob(blob, `תוצאות-${name}.${kind}`);
    },
    onError: () => toast.error("הייצוא נכשל. נסו שוב."),
  });

  const rows = query.data?.rows ?? [];

  return (
    <div className="space-y-5">
      <StageSummaries />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">טבלת תוצאות</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} מתחרים ב{CATEGORY_LABELS[category]}. הטבלה מתעדכנת לבד עם כל תוצאה חדשה.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="category-filter">קטגוריה</Label>
            <Select
              dir="rtl"
              value={category}
              onValueChange={(value) => {
                if (isAnyCategory(value)) navigate({ to: ".", search: { category: value } });
              }}
            >
              <SelectTrigger id="category-filter" className="w-52 bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>קטגוריות רישום</SelectLabel>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>קטגוריות איחוד</SelectLabel>
                  {UNION_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <DropdownMenu dir="rtl">
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="bg-card" disabled={exportMutation.isPending}>
                <Download />
                {exportMutation.isPending ? "מייצא…" : "ייצוא"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{CATEGORY_LABELS[category]}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => exportMutation.mutate({ kind: "xlsx", all: false })}>
                Excel – הקטגוריה שנבחרה
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => exportMutation.mutate({ kind: "csv", all: false })}>
                CSV – הקטגוריה שנבחרה
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>כל הקטגוריות</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => exportMutation.mutate({ kind: "xlsx", all: true })}>
                Excel – כל הקטגוריות
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => exportMutation.mutate({ kind: "csv", all: true })}>
                CSV – כל הקטגוריות
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {query.isError && <FormError>טעינת הטבלה נכשלה. רעננו את הדף.</FormError>}

      <div className="overflow-x-auto rounded-2xl border bg-card shadow-xs">
        <TooltipProvider delayDuration={100}>
          <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead>
            <tr className="bg-ink text-ink-foreground">
              <th rowSpan={2} className="px-3 py-2 text-center font-bold">
                מיקום
              </th>
              <th rowSpan={2} className="px-3 py-2 text-right font-bold">
                שם מלא
              </th>
              {[1, 2, 3, 4].map((n) => (
                <th
                  key={n}
                  colSpan={3}
                  className="border-r border-ink-foreground/20 px-3 py-1.5 text-center font-bold"
                >
                  מסלול טוב {n}
                </th>
              ))}
              <th rowSpan={2} className="border-r border-ink-foreground/20 px-3 py-2 text-center font-bold">
                ניקוד מצטבר
              </th>
              <th rowSpan={2} className="px-3 py-2 text-center font-bold">
                סך הניסיונות
              </th>
            </tr>
            <tr className="bg-ink/90 text-xs text-ink-foreground/80">
              {[1, 2, 3, 4].map((n) => (
                <Fragment key={n}>
                  <th className="border-r border-ink-foreground/20 px-2 py-1 font-medium">מסלול</th>
                  <th className="px-2 py-1 font-medium">ניקוד</th>
                  <th className="px-2 py-1 font-medium">ניסיונות</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {query.isPending && (
              <tr>
                <td colSpan={16} className="px-3 py-10 text-center text-muted-foreground">
                  טוען…
                </td>
              </tr>
            )}
            {query.isSuccess && rows.length === 0 && (
              <tr>
                <td colSpan={16} className="px-3 py-10 text-center text-muted-foreground">
                  אין עדיין מתחרים רשומים בקטגוריה הזו.
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const podium = row.rank !== null && row.rank <= 3;
              return (
                <tr
                  key={row.competitorId}
                  tabIndex={0}
                  onClick={() => setOpenCompetitor(row.competitorId)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setOpenCompetitor(row.competitorId);
                  }}
                  className={cn(
                    "cursor-pointer border-t outline-hidden transition-colors hover:bg-accent focus-visible:bg-accent",
                    podium && "bg-highlight/30 font-semibold hover:bg-highlight/50",
                  )}
                >
                  <td className="px-3 py-2.5 text-center">
                    {row.rank === null ? (
                      <span className="text-muted-foreground">–</span>
                    ) : (
                      <span
                        className={cn(
                          "inline-flex size-8 items-center justify-center rounded-full font-display text-base font-extrabold",
                          podium && "bg-highlight text-highlight-foreground",
                        )}
                      >
                        {row.rank}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">{row.fullName}</td>
                  {[0, 1, 2, 3].map((i) => {
                    const cell = row.counted[i];
                    return (
                      <Fragment key={i}>
                        <td className="border-r px-2 py-2.5 text-center">
                          {cell && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-block rounded px-1.5 py-0.5 underline decoration-dotted decoration-muted-foreground/60 underline-offset-4">
                                  {cell.routeNumber}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                className="rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-md"
                              >
                                <div dir="rtl" className="flex items-center gap-2 text-xs">
                                  <RouteSwatch color={cell.color} className="size-4" />
                                  <span className="font-medium">{cell.color}</span>
                                  <span className="text-muted-foreground">·</span>
                                  <span dir="ltr" className="font-bold">
                                    {cell.grade}
                                  </span>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center">{cell?.points ?? ""}</td>
                        <td className="px-2 py-2.5 text-center text-muted-foreground">
                          {cell?.attempts ?? ""}
                        </td>
                      </Fragment>
                    );
                  })}
                  <td className="border-r px-3 py-2.5 text-center font-display text-lg font-extrabold">
                    {row.totalPoints}
                  </td>
                  <td className="px-3 py-2.5 text-center">{row.totalAttempts}</td>
                </tr>
              );
            })}
          </tbody>
          </table>
        </TooltipProvider>
      </div>

      {openCompetitor && (
        <CompetitorDetailDialog competitorId={openCompetitor} onClose={() => setOpenCompetitor(null)} />
      )}
    </div>
  );
}
