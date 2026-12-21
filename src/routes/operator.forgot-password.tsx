import { useMutation } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/competition/brand";
import { OperatorAuthCard } from "@/components/competition/operator-auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { operatorRequestReset } from "@/lib/operator-auth.functions";

export const Route = createFileRoute("/operator/forgot-password")({
  head: () => ({
    meta: [
      { title: "שחזור סיסמת מפעיל – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "קבלת קישור חד-פעמי לקביעת סיסמה חדשה למפעיל." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const requestReset = useServerFn(operatorRequestReset);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => requestReset({ data: { email } }),
    onError: () => setError("השליחה נכשלה. בדקו את הכתובת ונסו שוב."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("יש להזין כתובת מייל תקינה.");
      return;
    }
    setError(null);
    mutation.mutate();
  }

  return (
    <OperatorAuthCard title="שחזור סיסמה">
      {mutation.isSuccess ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-muted px-3 py-3 text-sm">
            אם זו כתובת המייל של המפעיל, נשלח אליה קישור חד-פעמי לקביעת סיסמה חדשה. הקישור תקף לזמן
            מוגבל.
          </p>
          <Link to="/operator/login" className="block text-center text-sm text-primary underline underline-offset-4">
            חזרה לכניסה
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <p className="text-sm text-muted-foreground">
            הזינו את כתובת המייל שהגדרתם בכניסה הראשונה.
          </p>
          <div className="space-y-2">
            <Label htmlFor="email">כתובת מייל</Label>
            <Input
              id="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 text-base"
            />
          </div>
          {error && <FormError>{error}</FormError>}
          <Button type="submit" className="h-12 w-full text-base font-bold" disabled={mutation.isPending}>
            {mutation.isPending ? "שולח…" : "שליחת קישור"}
          </Button>
          <Link to="/operator/login" className="block text-center text-sm text-primary underline underline-offset-4">
            חזרה לכניסה
          </Link>
        </form>
      )}
    </OperatorAuthCard>
  );
}
