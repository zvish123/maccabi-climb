import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { FormError } from "@/components/competition/brand";
import { CompetitorDetailDialog } from "@/components/competition/competitor-detail-dialog";
import { ConfirmDelete } from "@/components/competition/confirm-delete";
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
import {
  COMPETITORS_KEY,
  LEADERBOARD_KEY,
  useOperatorRealtime,
} from "@/hooks/use-operator-realtime";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  isCategory,
  isValidNationalId,
  type Category,
} from "@/lib/competition";
import {
  createCompetitor,
  deleteCompetitor,
  getCompetitors,
  updateCompetitor,
} from "@/lib/operator.functions";
import type { CompetitorListItem } from "@/lib/operator.server";

export const Route = createFileRoute("/_authenticated/admin/competitors")({
  head: () => ({
    meta: [
      { title: "מתחרים – מפעיל – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "הוספה, עריכה ומחיקה של מתחרים ושל התוצאות שלהם." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CompetitorsPage,
});

function CompetitorsPage() {
  const queryClient = useQueryClient();
  const fetchCompetitors = useServerFn(getCompetitors);
  const removeCompetitor = useServerFn(deleteCompetitor);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<CompetitorListItem | "new" | null>(null);
  const [toDelete, setToDelete] = useState<CompetitorListItem | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  useOperatorRealtime();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery({
    queryKey: [...COMPETITORS_KEY, search],
    queryFn: () => fetchCompetitors({ data: { search } }),
    placeholderData: (previous) => previous,
  });

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: COMPETITORS_KEY }),
      queryClient.invalidateQueries({ queryKey: LEADERBOARD_KEY }),
    ]);
  }

  const remove = useMutation({
    mutationFn: (id: string) => removeCompetitor({ data: { id } }),
    onSuccess: async () => {
      await refresh();
      toast.success("המתחרה נמחק");
    },
    onError: () => toast.error("המחיקה נכשלה. נסו שוב."),
  });

  const rows = query.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">מתחרים</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} מתחרים. מוצגות רק 4 הספרות האחרונות של תעודת הזהות.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="competitor-search">חיפוש לפי שם או ת"ז מלאה</Label>
            <Input
              id="competitor-search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="שם, או מספר ת״ז מלא"
              className="w-64 bg-card"
            />
          </div>
          <Button onClick={() => setEditing("new")}>
            <Plus />
            הוספת מתחרה
          </Button>
        </div>
      </div>

      {query.isError && <FormError>טעינת המתחרים נכשלה. רעננו את הדף.</FormError>}

      <div className="rounded-2xl border bg-card shadow-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">שם מלא</TableHead>
              <TableHead className="text-right">קטגוריה</TableHead>
              <TableHead className="text-right">תעודת זהות</TableHead>
              <TableHead className="text-right">תוצאות שהוזנו</TableHead>
              <TableHead className="text-left">פעולות</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.isPending && (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  טוען…
                </TableCell>
              </TableRow>
            )}
            {query.isSuccess && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  {search ? "לא נמצאו מתחרים שמתאימים לחיפוש." : "עדיין אין מתחרים רשומים."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-semibold">
                  {c.firstName} {c.lastName}
                </TableCell>
                <TableCell>{CATEGORY_LABELS[c.category]}</TableCell>
                <TableCell dir="ltr" className="text-right tracking-wider">
                  ••••{c.idLast4}
                </TableCell>
                <TableCell>{c.resultCount}</TableCell>
                <TableCell>
                  <span className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setDetailId(c.id)}>
                      <ListChecks />
                      תוצאות
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`עריכת ${c.firstName} ${c.lastName}`}
                      onClick={() => setEditing(c)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:text-destructive"
                      aria-label={`מחיקת ${c.firstName} ${c.lastName}`}
                      onClick={() => setToDelete(c)}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {editing && (
        <CompetitorForm
          competitor={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
      {detailId && <CompetitorDetailDialog competitorId={detailId} onClose={() => setDetailId(null)} />}
      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`למחוק את ${toDelete?.firstName ?? ""} ${toDelete?.lastName ?? ""}?`}
        description="המתחרה וכל התוצאות שלו יימחקו. הרישומים ביומן השינויים נשארים."
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}

function CompetitorForm({
  competitor,
  onClose,
  onSaved,
}: {
  competitor: CompetitorListItem | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const create = useServerFn(createCompetitor);
  const update = useServerFn(updateCompetitor);
  const [firstName, setFirstName] = useState(competitor?.firstName ?? "");
  const [lastName, setLastName] = useState(competitor?.lastName ?? "");
  const [category, setCategory] = useState<Category | "">(competitor?.category ?? "");
  const [nationalId, setNationalId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!isCategory(category)) throw new Error("category");
      const base = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        category,
        nationalId,
      };
      return competitor
        ? update({ data: { ...base, id: competitor.id } })
        : create({ data: base });
    },
    onSuccess: async (result) => {
      if (result.status === "ok") {
        await onSaved();
        toast.success(competitor ? "הפרטים עודכנו" : "המתחרה נוסף");
        onClose();
      } else if (result.status === "id_taken") {
        setError("מספר תעודת הזהות כבר רשום למתחרה אחר.");
      } else {
        setError("מספר תעודת הזהות אינו תקין.");
      }
    },
    onError: () => setError("השמירה נכשלה. נסו שוב."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return setError("יש למלא שם פרטי ושם משפחה.");
    if (!isCategory(category)) return setError("יש לבחור קטגוריה.");
    if ((!competitor || nationalId !== "") && !isValidNationalId(nationalId)) {
      return setError("מספר תעודת הזהות אינו תקין.");
    }
    setError(null);
    mutation.mutate();
  }

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{competitor ? "עריכת מתחרה" : "הוספת מתחרה"}</DialogTitle>
          <DialogDescription>
            {competitor
              ? `ת"ז נוכחית: ••••${competitor.idLast4}. כל שינוי נרשם ביומן.`
              : "המתחרה יוכל להיכנס עם מספר תעודת הזהות שתזינו."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-first">שם פרטי</Label>
              <Input
                id="edit-first"
                maxLength={50}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-last">שם משפחה</Label>
              <Input
                id="edit-last"
                maxLength={50}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-category">קטגוריה</Label>
            <Select dir="rtl" value={category} onValueChange={(v) => setCategory(isCategory(v) ? v : "")}>
              <SelectTrigger id="edit-category" className="w-full">
                <SelectValue placeholder="בחירת קטגוריה" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-id">{competitor ? "מספר תעודת זהות חדש" : "מספר תעודת זהות"}</Label>
            <Input
              id="edit-id"
              dir="ltr"
              inputMode="numeric"
              maxLength={9}
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value.replace(/\D/g, ""))}
              placeholder={competitor ? "ריק = בלי שינוי" : ""}
            />
          </div>
          {error && <FormError>{error}</FormError>}
          <div className="flex gap-2">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "שומר…" : "שמירה"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              ביטול
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
