import { createFileRoute, Link } from "@tanstack/react-router";

import {
  CompetitorShell,
  LoadError,
  LoadingScreen,
} from "@/components/competition/competitor-shell";
import { RouteSwatch } from "@/components/competition/route-swatch";
import { useMyData } from "@/hooks/use-my-data";
import { RESULT_LABELS } from "@/lib/competition";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/my-results")({
  head: () => ({
    meta: [
      { title: "התוצאות שלי – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "המסלולים שהזנת, ארבעת המסלולים שנספרים והניקוד המצטבר." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MyResultsPage,
});

function MyResultsPage() {
  const query = useMyData();

  if (query.isPending) return <LoadingScreen />;
  if (query.isError) return <LoadError onRetry={() => query.refetch()} />;
  const data = query.data;
  if (!data.competitor) return <LoadingScreen />;

  return (
    <CompetitorShell
      name={`${data.competitor.firstName} ${data.competitor.lastName}`}
      category={data.competitor.category}
      status={data.status}
      routes={data.routes}
    >
      <h1 className="text-2xl font-extrabold">התוצאות שלי</h1>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-ink p-4 text-ink-foreground">
          <p className="text-xs text-ink-foreground/70">ניקוד מצטבר</p>
          <p className="font-display text-4xl font-extrabold text-highlight">{data.totalPoints}</p>
          <p className="text-xs text-ink-foreground/70">סכום 4 המסלולים הטובים</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">סך הניסיונות</p>
          <p className="font-display text-4xl font-extrabold">{data.totalAttempts}</p>
          <p className="text-xs text-muted-foreground">ב-4 המסלולים שנספרים</p>
        </div>
      </div>

      {data.results.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed p-6 text-center">
          <p className="font-semibold">עדיין לא הזנתם תוצאות</p>
          <p className="mt-1 text-sm text-muted-foreground">כל מסלול שתזינו יופיע כאן.</p>
          <Link
            to="/compete"
            className="mt-4 inline-flex h-12 items-center rounded-xl bg-primary px-6 font-bold text-primary-foreground"
          >
            להזנת תוצאה
          </Link>
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {data.results.map((result) => (
            <li
              key={result.routeNumber}
              className={cn(
                "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-2 bg-card p-3",
                result.counted ? "border-highlight bg-highlight/25" : "border-border",
              )}
            >
              <RouteSwatch color={result.color} className="size-9 rounded-lg" />
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-bold">
                  מסלול {result.routeNumber}
                  <span dir="ltr" className="text-sm font-semibold text-muted-foreground">
                    {result.grade}
                  </span>
                  {result.counted && (
                    <span className="rounded-full bg-highlight px-2 py-0.5 text-[11px] font-bold text-highlight-foreground">
                      נספר
                    </span>
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {result.attempts} ניסיונות · {RESULT_LABELS[result.resultType]}
                </p>
              </div>
              <p className="text-left">
                <span className="font-display text-2xl font-extrabold">{result.points}</span>
                <span className="block text-[11px] text-muted-foreground">נקודות</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </CompetitorShell>
  );
}
