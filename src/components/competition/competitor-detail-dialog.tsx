import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { COMPETITORS_KEY, DETAIL_KEY, LEADERBOARD_KEY } from "@/hooks/use-operator-realtime";
import { CATEGORY_LABELS, RESULT_LABELS, type ResultType } from "@/lib/competition";
import { getCompetitorDetail } from "@/lib/operator.functions";
import type { CompetitorDetail, DetailResult } from "@/lib/operator.server";
import { deleteResult, saveResult } from "@/lib/results-client";
import { cn } from "@/lib/utils";

import { FormError } from "./brand";
import { ConfirmDelete } from "./confirm-delete";
import { RouteSwatch } from "./route-swatch";

interface Draft {
  routeNumber: number | null;
  resultType: ResultType;
  attempts: string;
  isNew: boolean;
}

export function CompetitorDetailDialog({
  competitorId,
  onClose,
}: {
  competitorId: string;
  onClose: () => void;
}) {
  const fetchDetail = useServerFn(getCompetitorDetail);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<DetailResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: [...DETAIL_KEY, competitorId],
    queryFn: () => fetchDetail({ data: { id: competitorId } }),
  });

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: DETAIL_KEY }),
      queryClient.invalidateQueries({ queryKey: LEADERBOARD_KEY }),
      queryClient.invalidateQueries({ queryKey: COMPETITORS_KEY }),
    ]);
  }

  const save = useMutation({
    mutationFn: saveResult,
    onSuccess: async () => {
      await refresh();
      setDraft(null);
      setError(null);
      toast.success("התוצאה נשמרה");
    },
    onError: () => setError("השמירה נכשלה. נסו שוב."),
  });
  const remove = useMutation({
    mutationFn: (routeNumber: number) => deleteResult(competitorId, routeNumber),
    onSuccess: async () => {
      await refresh();
      toast.success("התוצאה נמחקה");
    },
    onError: () => toast.error("המחיקה נכשלה. נסו שוב."),
  });

  function submitDraft() {
    if (!draft) return;
    const attempts = Number(draft.attempts);
    if (draft.routeNumber === null) return setError("יש לבחור מסלול.");
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 999) {
      return setError("מספר הניסיונות חייב להיות מספר שלם, 1 לפחות.");
    }
    setError(null);
    save.mutate({
      competitorId,
      routeNumber: draft.routeNumber,
      resultType: draft.resultType,
      attempts,
    });
  }

  const detail: CompetitorDetail | null | undefined = query.data;
  const entered = new Set(detail?.results.map((r) => r.routeNumber));
  const freeRoutes = detail?.routes.filter((r) => !entered.has(r.routeNumber)) ?? [];

  return (
    <>
      <Dialog open onOpenChange={(next) => !next && onClose()}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">
              {detail ? `${detail.firstName} ${detail.lastName}` : "פרטי מתחרה"}
            </DialogTitle>
            <DialogDescription>
              {detail
                ? `${CATEGORY_LABELS[detail.category]} · ת"ז ••••${detail.idLast4} · ניקוד מצטבר ${detail.totalPoints} · סך ניסיונות ${detail.totalAttempts}`
                : "כל התוצאות של המתחרה"}
            </DialogDescription>
          </DialogHeader>

          {query.isPending && <p className="text-sm text-muted-foreground">טוען…</p>}
          {query.isError && <FormError>הטעינה נכשלה.</FormError>}
          {query.isSuccess && !detail && <FormError>המתחרה לא נמצא. ייתכן שנמחק.</FormError>}

          {detail && (
            <div className="space-y-4">
              {detail.results.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                  המתחרה עוד לא הזין תוצאות.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">מסלול</TableHead>
                      <TableHead className="text-right">תוצאה</TableHead>
                      <TableHead className="text-right">ניסיונות</TableHead>
                      <TableHead className="text-right">ניקוד</TableHead>
                      <TableHead className="text-left">פעולות</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.results.map((result) => (
                      <TableRow key={result.routeNumber} className={cn(result.counted && "bg-highlight/25")}>
                        <TableCell>
                          <span className="flex items-center gap-2 font-semibold">
                            <RouteSwatch color={result.color} />
                            {result.routeNumber}
                            <span dir="ltr" className="text-xs text-muted-foreground">
                              {result.grade}
                            </span>
                            {result.counted && (
                              <span className="rounded-full bg-highlight px-2 py-0.5 text-[11px] font-bold text-highlight-foreground">
                                נספר
                              </span>
                            )}
                          </span>
                        </TableCell>
                        <TableCell>{RESULT_LABELS[result.resultType]}</TableCell>
                        <TableCell>{result.attempts}</TableCell>
                        <TableCell className="font-bold">{result.points}</TableCell>
                        <TableCell>
                          <span className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`עריכת התוצאה למסלול ${result.routeNumber}`}
                              onClick={() => {
                                setError(null);
                                setDraft({
                                  routeNumber: result.routeNumber,
                                  resultType: result.resultType,
                                  attempts: String(result.attempts),
                                  isNew: false,
                                });
                              }}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:text-destructive"
                              aria-label={`מחיקת התוצאה למסלול ${result.routeNumber}`}
                              onClick={() => setToDelete(result)}
                            >
                              <Trash2 />
                            </Button>
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {draft ? (
                <div className="space-y-3 rounded-xl border bg-muted/50 p-4">
                  <p className="font-bold">
                    {draft.isNew ? "הוספת תוצאה" : `עריכת התוצאה למסלול ${draft.routeNumber}`}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="detail-route">מסלול</Label>
                      {draft.isNew ? (
                        <Select
                          dir="rtl"
                          value={draft.routeNumber === null ? "" : String(draft.routeNumber)}
                          onValueChange={(v) => setDraft({ ...draft, routeNumber: Number(v) })}
                        >
                          <SelectTrigger id="detail-route" className="w-full bg-background">
                            <SelectValue placeholder="בחירת מסלול" />
                          </SelectTrigger>
                          <SelectContent>
                            {freeRoutes.map((r) => (
                              <SelectItem key={r.routeNumber} value={String(r.routeNumber)}>
                                {r.routeNumber} · {r.grade} · {r.color}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input id="detail-route" value={draft.routeNumber ?? ""} disabled />
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="detail-type">תוצאה</Label>
                      <Select
                        dir="rtl"
                        value={draft.resultType}
                        onValueChange={(v) =>
                          setDraft({ ...draft, resultType: v === "zone" ? "zone" : "top" })
                        }
                      >
                        <SelectTrigger id="detail-type" className="w-full bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="top">Top</SelectItem>
                          <SelectItem value="zone">Zone</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="detail-attempts">ניסיונות</Label>
                      <Input
                        id="detail-attempts"
                        type="number"
                        min={1}
                        step={1}
                        dir="ltr"
                        className="bg-background"
                        value={draft.attempts}
                        onChange={(e) => setDraft({ ...draft, attempts: e.target.value })}
                      />
                    </div>
                  </div>
                  {error && <FormError>{error}</FormError>}
                  <div className="flex gap-2">
                    <Button onClick={submitDraft} disabled={save.isPending}>
                      {save.isPending ? "שומר…" : "שמירה"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDraft(null);
                        setError(null);
                      }}
                    >
                      ביטול
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  disabled={freeRoutes.length === 0}
                  onClick={() =>
                    setDraft({ routeNumber: null, resultType: "top", attempts: "1", isNew: true })
                  }
                >
                  <Plus />
                  הוספת תוצאה
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`למחוק את התוצאה למסלול ${toDelete?.routeNumber ?? ""}?`}
        description="המחיקה תירשם ביומן השינויים ותשפיע מיד על הדירוג."
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete.routeNumber);
          setToDelete(null);
        }}
      />
    </>
  );
}
