import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, ListOrdered, Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { FormError } from "@/components/competition/brand";
import {
  CompetitorShell,
  LoadError,
  LoadingScreen,
} from "@/components/competition/competitor-shell";
import { RouteSwatch } from "@/components/competition/route-swatch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MY_DATA_KEY, useMyData } from "@/hooks/use-my-data";
import { RESULT_LABELS, uniqueGradeScores, type ResultType } from "@/lib/competition";
import type { MyResultDto, RouteDto } from "@/lib/competitor.server";
import {
  SaveError,
  deleteResult,
  retryOnNetwork,
  saveResult,
  zoneToTopMessage,
} from "@/lib/results-client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/compete")({
  head: () => ({
    meta: [
      { title: "הזנת תוצאה – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "בחירת מסלול, צפייה בטבלת הדירוגים והזנת תוצאה בתחרות." },
      { property: "og:title", content: "הזנת תוצאה – אליפות מכבי הפתוחה 2026" },
      {
        property: "og:description",
        content: "בחירת מסלול, צפייה בטבלת הדירוגים והזנת תוצאה בתחרות.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CompetePage,
});

const BLOCKED_TEXT = {
  not_open: "התחרות טרם נפתחה. אפשר יהיה להזין תוצאות כשהיא תיפתח.",
  closed: "התחרות הסתיימה, לא ניתן להזין תוצאות.",
} as const;

function CompetePage() {
  const query = useMyData();
  const [selected, setSelected] = useState<RouteDto | null>(null);
  const [showGradeScores, setShowGradeScores] = useState(false);

  if (query.isPending) return <LoadingScreen />;
  if (query.isError) return <LoadError onRetry={() => query.refetch()} />;
  const data = query.data;
  if (!data.competitor) return <LoadingScreen />;

  const resultByRoute = new Map(data.results.map((r) => [r.routeNumber, r]));
  const gradeScores = uniqueGradeScores(data.routes);
  const open = data.status === "open";

  return (
    <CompetitorShell
      name={`${data.competitor.firstName} ${data.competitor.lastName}`}
      category={data.competitor.category}
      status={data.status}
    >
      {!open && (
        <p className="mb-4 rounded-xl border border-warning/50 bg-warning/15 px-4 py-3 text-sm font-semibold">
          {BLOCKED_TEXT[data.status === "closed" ? "closed" : "not_open"]}
        </p>
      )}

      <h1 className="text-2xl font-extrabold">בחירת מסלול</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {data.results.length} מתוך {data.routes.length} מסלולים הוזנו
      </p>

      <ul className="mt-4 grid grid-cols-2 gap-3">
        {data.routes.map((route) => {
          const result = resultByRoute.get(route.routeNumber);
          return (
            <li key={route.routeNumber}>
              <button
                type="button"
                disabled={!open}
                onClick={() => setSelected(route)}
                className={cn(
                  "flex w-full flex-col gap-2 rounded-2xl border-2 bg-card p-3 text-right shadow-xs transition-colors",
                  "disabled:cursor-not-allowed disabled:opacity-60",
                  result ? "border-primary bg-accent" : "border-border",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <RouteSwatch color={route.color} className="size-7 rounded-lg" />
                    <span className="font-display text-2xl font-extrabold leading-none">
                      {route.routeNumber}
                    </span>
                  </span>
                  <span dir="ltr" className="text-sm font-semibold text-muted-foreground">
                    {route.grade}
                  </span>
                </span>
                {result ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-primary">
                    <Check className="size-3.5" />
                    {result.attempts} ניסיונות · {RESULT_LABELS[result.resultType]}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">טרם הוזן</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <Button
        variant="outline"
        className="mt-4 h-12 w-full border-2 text-base font-bold"
        onClick={() => setShowGradeScores(true)}
      >
        <ListOrdered />
        טבלת דירוגים וניקוד
      </Button>

      <Dialog open={showGradeScores} onOpenChange={setShowGradeScores}>
        <DialogContent className="max-h-[85vh] max-w-sm gap-4 overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">דירוגים וניקוד</DialogTitle>
            <DialogDescription>הניקוד המתקבל בכל דירוג עבור Top או Zone.</DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-xl border">
            <table className="w-full border-collapse text-center">
              <thead className="bg-ink text-ink-foreground">
                <tr>
                  <th className="px-3 py-3 font-bold">דירוג</th>
                  <th className="px-3 py-3 font-bold">Top</th>
                  <th className="px-3 py-3 font-bold">Zone</th>
                </tr>
              </thead>
              <tbody>
                {gradeScores.map((route) => (
                  <tr key={route.grade} className="border-t">
                    <td dir="ltr" className="px-3 py-2.5 font-display text-lg font-extrabold">
                      {route.grade}
                    </td>
                    <td className="px-3 py-2.5 font-bold">{route.topPoints}</td>
                    <td className="px-3 py-2.5 font-bold">{route.zonePoints}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {selected && (
        <ResultDialog
          key={selected.routeNumber}
          competitorId={data.competitor.id}
          route={selected}
          existing={resultByRoute.get(selected.routeNumber) ?? null}
          onClose={() => setSelected(null)}
        />
      )}
    </CompetitorShell>
  );
}

const ERROR_TEXT: Record<SaveError["kind"], string> = {
  network: "השליחה נכשלה, כנראה בגלל קליטה חלשה. הנתונים נשארו בטופס.",
  not_allowed: "התחרות אינה פתוחה כרגע, ולכן לא ניתן לשמור או למחוק תוצאות.",
  zone_to_top: "מספר הניסיונות ל-Top חייב להיות גדול ממספר הניסיונות שדיווחת ל-Zone.",
  other: "השמירה נכשלה. הנתונים נשארו בטופס, נסו שוב.",
};

function ResultDialog({
  competitorId,
  route,
  existing,
  onClose,
}: {
  competitorId: string;
  route: RouteDto;
  existing: MyResultDto | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [resultType, setResultType] = useState<ResultType | null>(existing?.resultType ?? null);
  const [attempts, setAttempts] = useState(existing?.attempts ?? 1);
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = useMutation({
    mutationFn: saveResult,
    retry: retryOnNetwork,
    retryDelay: (attempt) => 1500 * (attempt + 1),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MY_DATA_KEY });
      toast.success(`התוצאה למסלול ${route.routeNumber} נשמרה`);
      onClose();
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteResult(competitorId, route.routeNumber),
    retry: retryOnNetwork,
    retryDelay: (attempt) => 1500 * (attempt + 1),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MY_DATA_KEY });
      toast.success(`התוצאה למסלול ${route.routeNumber} נמחקה`);
      onClose();
    },
  });

  const busy = save.isPending || remove.isPending;
  const failure = save.error ?? remove.error;
  const failureKind = failure instanceof SaveError ? failure.kind : failure ? "other" : null;
  const validAttempts = Number.isInteger(attempts) && attempts >= 1 && attempts <= 999;
  // A Top after a reported Zone needs more attempts; the database enforces the same rule.
  const zoneAttempts = existing?.resultType === "zone" ? existing.attempts : null;
  const zoneToTopBlocked =
    zoneAttempts !== null && resultType === "top" && validAttempts && attempts <= zoneAttempts;

  function send() {
    if (!resultType || !validAttempts || zoneToTopBlocked) return;
    save.mutate({ competitorId, routeNumber: route.routeNumber, resultType, attempts });
  }

  return (
    <>
      <Dialog open onOpenChange={(next) => !next && !busy && onClose()}>
        <DialogContent className="max-w-md gap-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-2xl">
              <RouteSwatch color={route.color} className="size-8 rounded-lg" />
              מסלול {route.routeNumber}
              <span dir="ltr" className="text-base font-semibold text-muted-foreground">
                {route.grade}
              </span>
            </DialogTitle>
            <DialogDescription>
              {step === "confirm"
                ? "בדקו שהפרטים נכונים לפני השליחה."
                : existing
                  ? "כבר הזנתם תוצאה למסלול הזה. אפשר לעדכן או למחוק אותה."
                  : "בחרו תוצאה ומספר ניסיונות."}
            </DialogDescription>
          </DialogHeader>

          {step === "form" ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="תוצאה">
                {(["top", "zone"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={resultType === type}
                    onClick={() => setResultType(type)}
                    className={cn(
                      "h-20 rounded-2xl border-2 font-display text-2xl font-extrabold transition-colors",
                      resultType === type
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card",
                    )}
                  >
                    {RESULT_LABELS[type]}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <Label htmlFor="attempts">מספר ניסיונות</Label>
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="size-14 rounded-2xl"
                    aria-label="פחות ניסיון אחד"
                    disabled={attempts <= 1}
                    onClick={() => setAttempts((n) => Math.max(1, n - 1))}
                  >
                    <Minus className="size-6" />
                  </Button>
                  <Input
                    id="attempts"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={999}
                    step={1}
                    dir="ltr"
                    value={Number.isNaN(attempts) ? "" : attempts}
                    onChange={(e) => setAttempts(e.target.value === "" ? NaN : Number(e.target.value))}
                    className="h-14 text-center text-2xl font-bold"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="size-14 rounded-2xl"
                    aria-label="עוד ניסיון אחד"
                    onClick={() => setAttempts((n) => (Number.isNaN(n) ? 1 : Math.min(999, n + 1)))}
                  >
                    <Plus className="size-6" />
                  </Button>
                </div>
                {!validAttempts && (
                  <p className="text-sm text-destructive">מספר הניסיונות חייב להיות מספר שלם, 1 לפחות.</p>
                )}
                {zoneToTopBlocked && zoneAttempts !== null && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {zoneToTopMessage(zoneAttempts)}
                  </p>
                )}
              </div>

              {failureKind && <FormError>{ERROR_TEXT[failureKind]}</FormError>}

              <Button
                className="h-14 w-full text-lg font-bold"
                disabled={!resultType || !validAttempts || zoneToTopBlocked || busy}
                onClick={() => {
                  save.reset();
                  remove.reset();
                  setStep("confirm");
                }}
              >
                המשך לאישור
              </Button>
              {existing && (
                <Button
                  variant="ghost"
                  className="h-12 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 />
                  {remove.isPending ? "מוחק…" : "מחיקת התוצאה"}
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-muted p-4 text-center">
                <div>
                  <dt className="text-xs text-muted-foreground">תוצאה</dt>
                  <dd className="font-display text-3xl font-extrabold">
                    {resultType ? RESULT_LABELS[resultType] : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">ניסיונות</dt>
                  <dd className="font-display text-3xl font-extrabold">{attempts}</dd>
                </div>
              </dl>

              {failureKind && <FormError>{ERROR_TEXT[failureKind]}</FormError>}

              <Button className="h-14 w-full text-lg font-bold" disabled={busy} onClick={send}>
                {save.isPending
                  ? save.failureCount > 0
                    ? "מנסה שוב…"
                    : "שולח…"
                  : failureKind
                    ? "נסה שוב"
                    : "אישור ושליחה"}
              </Button>
              <Button
                variant="outline"
                className="h-12 w-full"
                disabled={busy}
                onClick={() => setStep("form")}
              >
                חזרה לעריכה
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>למחוק את התוצאה למסלול {route.routeNumber}?</AlertDialogTitle>
            <AlertDialogDescription>
              אחרי המחיקה המסלול יחזור להיות "טרם הוזן". אפשר להזין אותו מחדש כל עוד התחרות פתוחה.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => remove.mutate()}
            >
              מחיקה
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
