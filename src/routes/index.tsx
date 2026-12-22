import { useMutation } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";

import { BrandBand, FormError } from "@/components/competition/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  isCategory,
  isValidNationalId,
  type Category,
} from "@/lib/competition";
import { competitorLogin, competitorRegister } from "@/lib/competitor.functions";
import { applySession } from "@/lib/session";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "כניסת מתחרים – אליפות מכבי הפתוחה 2026" },
      {
        name: "description",
        content: "כניסה והרשמה למתחרים באליפות מכבי הפתוחה 2026, רוקיז תל אביב. הזנת תוצאות מהטלפון.",
      },
      { property: "og:title", content: "כניסת מתחרים – אליפות מכבי הפתוחה 2026" },
      {
        property: "og:description",
        content: "כניסה והרשמה למתחרים באליפות מכבי הפתוחה 2026, רוקיז תל אביב.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const MESSAGES = {
  invalid_id: "מספר תעודת הזהות אינו תקין. בדקו שהקלדתם את כל הספרות, כולל ספרת הביקורת.",
  rate_limited: "יותר מדי ניסיונות כניסה. המתינו דקה ונסו שוב.",
  temporarily_unavailable: "הכניסה לא הצליחה אחרי כמה ניסיונות אוטומטיים. המתינו כמה שניות ונסו שוב.",
  network: "הכניסה נכשלה. בדקו את הקליטה ונסו שוב.",
} as const;

function Index() {
  const navigate = useNavigate();
  const login = useServerFn(competitorLogin);
  const register = useServerFn(competitorRegister);

  const [step, setStep] = useState<"id" | "register">("id");
  const [nationalId, setNationalId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [error, setError] = useState<string | null>(null);

  // A device that is still signed in goes straight to result entry.
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) navigate({ to: "/compete", replace: true });
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const loginMutation = useMutation({
    mutationFn: (id: string) => login({ data: { nationalId: id } }),
    onSuccess: async (result) => {
      if (result.status === "ok") {
        await applySession(result.session);
        navigate({ to: "/compete", replace: true });
      } else if (result.status === "not_registered") {
        setError(null);
        setStep("register");
      } else {
        setError(MESSAGES[result.status]);
      }
    },
    onError: () => setError(MESSAGES.network),
  });

  const registerMutation = useMutation({
    mutationFn: (input: { nationalId: string; firstName: string; lastName: string; category: Category }) =>
      register({ data: input }),
    onSuccess: async (result) => {
      if (result.status === "ok") {
        await applySession(result.session);
        navigate({ to: "/compete", replace: true });
      } else if (result.status === "not_registered") {
        setError(MESSAGES.network);
      } else {
        setError(MESSAGES[result.status]);
      }
    },
    onError: () => setError(MESSAGES.network),
  });

  function submitId(event: FormEvent) {
    event.preventDefault();
    if (!isValidNationalId(nationalId)) {
      setError(MESSAGES.invalid_id);
      return;
    }
    setError(null);
    loginMutation.mutate(nationalId);
  }

  function submitRegistration(event: FormEvent) {
    event.preventDefault();
    if (!isValidNationalId(nationalId)) {
      setError(MESSAGES.invalid_id);
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setError("יש למלא שם פרטי ושם משפחה.");
      return;
    }
    if (!isCategory(category)) {
      setError("יש לבחור קטגוריה.");
      return;
    }
    setError(null);
    registerMutation.mutate({
      nationalId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      category,
    });
  }

  return (
    <div className="min-h-screen bg-background">
      <BrandBand>
        <p className="mt-3 max-w-xs text-sm text-ink-foreground/80">
          הזנת תוצאות מהטלפון. נכנסים עם מספר תעודת זהות בלבד.
        </p>
      </BrandBand>

      <main className="mx-auto -mt-5 max-w-md px-4 pb-10">
        <div className="relative rounded-2xl border bg-card p-5 shadow-lg">
          {step === "id" ? (
            <form onSubmit={submitId} className="space-y-4" noValidate>
              <h2 className="text-xl font-bold">כניסת מתחרים</h2>
              <div className="space-y-2">
                <Label htmlFor="national-id">מספר תעודת זהות</Label>
                <Input
                  id="national-id"
                  inputMode="numeric"
                  autoComplete="off"
                  dir="ltr"
                  maxLength={9}
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value.replace(/\D/g, ""))}
                  className="h-14 text-center text-2xl font-semibold tracking-[0.2em]"
                  placeholder="000000000"
                />
              </div>
              {error && <FormError>{error}</FormError>}
              <Button
                type="submit"
                className="h-14 w-full text-lg font-bold"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? "מתחברים…" : "כניסה"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                פעם ראשונה? הקלידו את מספר תעודת הזהות ונעבור להרשמה.
              </p>
            </form>
          ) : (
            <form onSubmit={submitRegistration} className="space-y-4" noValidate>
              <div>
                <h2 className="text-xl font-bold">הרשמה לתחרות</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  המספר עדיין לא רשום. משלימים פרטים פעם אחת בלבד.
                </p>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2">
                <span className="text-sm text-muted-foreground">תעודת זהות</span>
                <span className="flex items-center gap-3">
                  <span dir="ltr" className="font-semibold tracking-widest">
                    {nationalId}
                  </span>
                  <button
                    type="button"
                    className="text-sm font-medium text-primary underline underline-offset-2"
                    onClick={() => {
                      setStep("id");
                      setError(null);
                    }}
                  >
                    שינוי
                  </button>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="first-name">שם פרטי</Label>
                  <Input
                    id="first-name"
                    autoComplete="given-name"
                    maxLength={50}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="h-12 text-base"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last-name">שם משפחה</Label>
                  <Input
                    id="last-name"
                    autoComplete="family-name"
                    maxLength={50}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="h-12 text-base"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">קטגוריה</Label>
                <Select
                  dir="rtl"
                  value={category}
                  onValueChange={(v) => setCategory(isCategory(v) ? v : "")}
                >
                  <SelectTrigger id="category" className="h-12 w-full text-base">
                    <SelectValue placeholder="בחירת קטגוריה" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} className="py-2.5 text-base">
                        {CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  אחרי ההרשמה רק המפעיל יכול לשנות שם או קטגוריה.
                </p>
              </div>
              {error && <FormError>{error}</FormError>}
              <Button
                type="submit"
                className="h-14 w-full text-lg font-bold"
                disabled={registerMutation.isPending}
              >
                {registerMutation.isPending ? "נרשם…" : "הרשמה וכניסה"}
              </Button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-sm">
          <Link to="/operator/login" className="font-medium text-muted-foreground underline underline-offset-4">
            כניסת מפעיל
          </Link>
        </p>
      </main>
    </div>
  );
}
