import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { FormError } from "@/components/competition/brand";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  MASTERS_CATEGORIES,
  OTHER_CATEGORIES,
  STATUS_LABELS,
  competitionStatus,
  type Category,
} from "@/lib/competition";
import { formatIsrael, fromIsraelInput, toIsraelInput } from "@/lib/israel-time";
import { SETTINGS_KEY, settingsOptions } from "@/lib/operator-state";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/competition")({
  head: () => ({
    meta: [
      { title: "פתיחה וסגירה – מפעיל – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "פתיחה וסגירה לפי קטגוריות ושלבי התחרות, בשעון ישראל." },
      { property: "og:title", content: "פתיחה וסגירה לפי קטגוריות – אליפות מכבי הפתוחה 2026" },
      { property: "og:description", content: "ניהול שלב המאסטרס ושלב שאר הקטגוריות." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CompetitionPage,
});

async function saveTimes(times: {
  opens_at: string | null;
  closes_at: string | null;
  active_categories?: Category[];
}) {
  const { data, error } = await supabase
    .from("competition_settings")
    .update(times)
    .eq("id", true)
    .select("id");
  if (error || data.length === 0) throw new Error("save failed");
}

function CompetitionPage() {
  const queryClient = useQueryClient();
  const settings = useQuery(settingsOptions);
  const [opens, setOpens] = useState("");
  const [closes, setCloses] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  const opensAt = settings.data?.opensAt ?? null;
  const closesAt = settings.data?.closesAt ?? null;
  useEffect(() => {
    setOpens(toIsraelInput(opensAt));
    setCloses(toIsraelInput(closesAt));
  }, [opensAt, closesAt]);

  useEffect(() => {
    if (settings.data) setCategories([...settings.data.activeCategories]);
  }, [settings.data?.activeCategories]);

  const mutation = useMutation({
    mutationFn: saveTimes,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SETTINGS_KEY });
      toast.success("הגדרות התחרות עודכנו");
    },
    onError: () => setError("השמירה נכשלה. נסו שוב."),
  });

  if (settings.isPending) return <p className="text-muted-foreground">טוען…</p>;
  if (settings.isError) return <FormError>טעינת ההגדרות נכשלה. רעננו את הדף.</FormError>;

  const status = competitionStatus(opensAt, closesAt);

  function saveSchedule() {
    if (categories.length === 0) return setError("יש לבחור לפחות קטגוריה אחת לפתיחה.");
    const nextOpens = opens ? fromIsraelInput(opens) : null;
    const nextCloses = closes ? fromIsraelInput(closes) : null;
    if (nextOpens && nextCloses && new Date(nextCloses) <= new Date(nextOpens)) {
      return setError("מועד הסגירה חייב להיות אחרי מועד הפתיחה.");
    }
    setError(null);
    mutation.mutate({ opens_at: nextOpens, closes_at: nextCloses, active_categories: categories });
  }

  function openNow() {
    if (categories.length === 0) return setError("יש לבחור לפחות קטגוריה אחת לפתיחה.");
    const now = new Date();
    setError(null);
    // A closing time that already passed would keep the competition closed.
    const keepClose = closesAt && new Date(closesAt) > now ? closesAt : null;
    mutation.mutate({
      opens_at: now.toISOString(),
      closes_at: keepClose,
      active_categories: categories,
    });
  }

  function closeNow() {
    const now = new Date();
    setError(null);
    const keepOpen = opensAt && new Date(opensAt) < now ? opensAt : now.toISOString();
    mutation.mutate({ opens_at: keepOpen, closes_at: now.toISOString() });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-extrabold">פתיחה וסגירה של התחרות</h1>

      <section
        className={cn(
          "rounded-2xl p-6",
          status === "open" && "bg-success text-success-foreground",
          status === "not_open" && "bg-warning text-warning-foreground",
          status === "closed" && "bg-ink text-ink-foreground",
        )}
      >
        <p className="text-sm font-semibold opacity-80">סטטוס התחרות</p>
        <p className="font-display text-5xl font-extrabold">{STATUS_LABELS[status]}</p>
        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="opacity-80">פתיחה (שעון ישראל)</dt>
            <dd className="font-bold">{formatIsrael(opensAt)}</dd>
          </div>
          <div>
            <dt className="opacity-80">סגירה (שעון ישראל)</dt>
            <dd className="font-bold">{formatIsrael(closesAt)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm font-semibold">
          קטגוריות שנשמרו לשלב:{" "}
          {settings.data.activeCategories.map((c) => CATEGORY_LABELS[c]).join(" · ") ||
            "ללא קטגוריות"}
        </p>
      </section>

      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-bold">קטגוריות משתתפות בשלב</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          בחרו שלב או קטגוריות בנפרד, ואז לחצו על פתיחה או שמירת המועדים. קטגוריות שלא נבחרו יישארו
          סגורות, והתוצאות שלהן יישמרו.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setCategories([...MASTERS_CATEGORIES])}
          >
            בחירת שלב 1 — מאסטרס בלבד
          </Button>
          <Button
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setCategories([...OTHER_CATEGORIES])}
          >
            בחירת שלב 2 — ללא מאסטרס
          </Button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {CATEGORIES.map((c) => (
            <Label
              key={c}
              htmlFor={`active-${c}`}
              className="flex items-center gap-3 rounded-xl border p-3"
            >
              <Checkbox
                id={`active-${c}`}
                checked={categories.includes(c)}
                disabled={mutation.isPending}
                onCheckedChange={(checked) =>
                  setCategories((previous) =>
                    checked === true ? [...previous, c] : previous.filter((value) => value !== c),
                  )
                }
              />
              {CATEGORY_LABELS[c]}
            </Label>
          ))}
        </div>
        {error && (
          <div className="mt-4">
            <FormError>{error}</FormError>
          </div>
        )}
      </section>

      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-bold">פעולה מיידית</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          רק הקטגוריות שנבחרו יוכלו להזין, לערוך ולמחוק תוצאות בזמן הפתיחה. מעבר לשלב 2 סוגר את
          המאסטרס. המפעיל יכול תמיד.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            className="h-12 bg-success px-6 text-base font-bold text-success-foreground hover:bg-success/90"
            disabled={mutation.isPending || categories.length === 0}
            onClick={openNow}
          >
            פתיחת הקטגוריות שנבחרו עכשיו
          </Button>
          <Button
            variant="destructive"
            className="h-12 px-6 text-base font-bold"
            disabled={mutation.isPending || status === "closed"}
            onClick={closeNow}
          >
            סגירת השלב עכשיו
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-xl font-bold">תזמון מראש</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          התאריך והשעה הם בשעון ישראל, בלי קשר לשעון של המחשב.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="opens-at">מועד פתיחה</Label>
            <Input
              id="opens-at"
              type="datetime-local"
              dir="ltr"
              value={opens}
              onChange={(e) => setOpens(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="closes-at">מועד סגירה</Label>
            <Input
              id="closes-at"
              type="datetime-local"
              dir="ltr"
              value={closes}
              onChange={(e) => setCloses(e.target.value)}
            />
          </div>
        </div>
        <Button className="mt-4" disabled={mutation.isPending} onClick={saveSchedule}>
          {mutation.isPending ? "שומר…" : "שמירת הקטגוריות והמועדים"}
        </Button>
      </section>
    </div>
  );
}
