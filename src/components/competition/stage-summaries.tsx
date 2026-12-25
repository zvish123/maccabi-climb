import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";

import { FormError } from "@/components/competition/brand";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LEADERBOARD_KEY } from "@/hooks/use-operator-realtime";
import { CATEGORY_LABELS, STAGE_LABELS } from "@/lib/competition";
import { generateStageText, getStageSummaries } from "@/lib/operator.functions";
import type { StageCategorySummary, StageSummary, StageText } from "@/lib/stage-summary.server";
import { cn } from "@/lib/utils";

const TEXT_ERRORS: Record<Exclude<StageText["status"], "ok">, string> = {
  no_results: "אין עדיין תוצאות בשלב הזה.",
  no_credits: "נגמרה יתרת ה-AI. יש להוסיף קרדיטים ב-Lovable ואז לנסות שוב.",
  busy: "שירות ה-AI עמוס כרגע. המתינו דקה ונסו שוב.",
  failed: "יצירת הסיכום נכשלה. הנתונים והמובילים שמוצגים כאן נכונים; אפשר לנסות שוב.",
};

/** Per-stage participants and leaders. Lives under the leaderboard key, so it updates live. */
export function StageSummaries() {
  const fetchSummaries = useServerFn(getStageSummaries);
  const query = useQuery({
    queryKey: [...LEADERBOARD_KEY, "stages"],
    queryFn: () => fetchSummaries(),
  });

  return (
    <section aria-labelledby="stage-summaries-title" className="space-y-3">
      <h2 id="stage-summaries-title" className="text-2xl font-extrabold">
        סיכום לפי שלבים
      </h2>
      {query.isError && <FormError>טעינת הסיכום נכשלה. רעננו את הדף.</FormError>}
      {query.isPending && <Skeleton className="h-64 rounded-2xl" />}
      {query.data && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          {query.data.map((summary) => (
            <StageCard key={summary.stage} summary={summary} />
          ))}
        </div>
      )}
    </section>
  );
}

function StageCard({ summary }: { summary: StageSummary }) {
  const { stage } = summary;
  const titleId = `stage-${stage}-title`;
  return (
    <article aria-labelledby={titleId} className="rounded-2xl border bg-card p-5 shadow-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={titleId} className="text-lg font-bold">
          {STAGE_LABELS[stage]}
        </h3>
        <p className="text-sm text-muted-foreground">
          <span className="font-display text-2xl font-extrabold text-foreground">
            {summary.participants}
          </span>{" "}
          {summary.participants === 1 ? "משתתף" : "משתתפים"} עם תוצאות, מתוך {summary.registered}{" "}
          רשומים
        </p>
      </div>

      <div
        className={cn(
          "mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2",
          stage === "others" && "xl:grid-cols-4",
        )}
      >
        {summary.categories.map((c) => (
          <CategoryLeaders key={c.category} summary={c} />
        ))}
      </div>

      <StageTextPanel summary={summary} />
    </article>
  );
}

function CategoryLeaders({ summary }: { summary: StageCategorySummary }) {
  return (
    <div className="min-w-0 border-t pt-2">
      <h4 className="flex items-baseline justify-between gap-2 text-sm font-bold">
        {CATEGORY_LABELS[summary.category]}
        <span className="shrink-0 text-xs font-normal text-muted-foreground">
          משתתפים: {summary.participants}
        </span>
      </h4>
      {summary.leaders.length === 0 ? (
        <p className="mt-1.5 text-sm text-muted-foreground">אין עדיין תוצאות</p>
      ) : (
        <ol className="mt-1.5 space-y-1 text-sm">
          {summary.leaders.map((leader) => (
            <li
              key={leader.competitorId}
              className={cn(
                "grid grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-1.5",
                leader.rank === 1 && "font-semibold",
              )}
            >
              <span className="text-muted-foreground">{leader.rank}.</span>
              <span className="break-words">{leader.fullName}</span>
              <span>{leader.totalPoints} נק׳</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function StageTextPanel({ summary }: { summary: StageSummary }) {
  const generate = useServerFn(generateStageText);
  // Runs only from the button: every call is billed, so it never starts or repeats by itself.
  const query = useQuery({
    queryKey: ["stage-text", summary.stage],
    queryFn: () => generate({ data: { stage: summary.stage } }),
    enabled: false,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const result = query.data;
  const outdated =
    result?.status === "ok" && JSON.stringify(result.basis) !== JSON.stringify(summary);
  const error = query.isError
    ? TEXT_ERRORS.failed
    : result && result.status !== "ok"
      ? TEXT_ERRORS[result.status]
      : null;

  return (
    <div className="mt-5 rounded-xl bg-secondary/60 p-4">
      <div aria-live="polite" className="space-y-2 not-empty:mb-3">
        {query.isFetching ? (
          <p className="text-sm text-muted-foreground">כותב סיכום…</p>
        ) : (
          <>
            {result?.status === "ok" && <p className="leading-relaxed">{result.text}</p>}
            {outdated && <p className="text-sm font-semibold">התוצאות השתנו מאז שהסיכום נכתב.</p>}
            {error && <FormError>{error}</FormError>}
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          className="bg-card"
          disabled={query.isFetching || summary.participants === 0}
          onClick={() => void query.refetch()}
        >
          <Sparkles />
          {result?.status === "ok" ? "עדכון סיכום AI" : "יצירת סיכום AI"}
        </Button>
        <p className="text-xs text-muted-foreground">
          {summary.participants === 0
            ? "אפשר ליצור סיכום אחרי שתוזן תוצאה ראשונה."
            : "הטקסט נכתב ב-AI. המספרים והמובילים למעלה הם הקובעים."}
        </p>
      </div>
    </div>
  );
}
