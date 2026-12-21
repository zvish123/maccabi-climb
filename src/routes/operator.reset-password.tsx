import { useMutation } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";

import { FormError } from "@/components/competition/brand";
import {
  NewPasswordFields,
  passwordProblem,
} from "@/components/competition/new-password-fields";
import { OperatorAuthCard } from "@/components/competition/operator-auth-card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { operatorResetPassword } from "@/lib/operator-auth.functions";

export const Route = createFileRoute("/operator/reset-password")({
  head: () => ({
    meta: [
      { title: "קביעת סיסמה חדשה – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "קביעת סיסמה חדשה למפעיל דרך הקישור שנשלח במייל." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const resetPassword = useServerFn(operatorResetPassword);
  const [linkState, setLinkState] = useState<"checking" | "valid" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);

  // The emailed link signs the operator in; without that session the link is no longer valid.
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setLinkState(data.session ? "valid" : "invalid");
    });
    return () => {
      active = false;
    };
  }, []);

  const mutation = useMutation({
    mutationFn: () => resetPassword({ data: { password } }),
    onSuccess: (result) => {
      if (result.status === "weak_password") {
        setError("הסיסמה הזו מופיעה ברשימות של סיסמאות נפוצות או שדלפו. בחרו סיסמה אחרת.");
        return;
      }
      navigate({ to: "/admin", replace: true });
    },
    onError: () => setError("קביעת הסיסמה נכשלה. ייתכן שהקישור כבר נוצל; בקשו קישור חדש."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(password, repeat);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    mutation.mutate();
  }

  return (
    <OperatorAuthCard title="קביעת סיסמה חדשה">
      {linkState === "checking" && <p className="text-sm text-muted-foreground">בודק את הקישור…</p>}
      {linkState === "invalid" && (
        <div className="space-y-4">
          <FormError>הקישור אינו תקף או שפג תוקפו.</FormError>
          <Link to="/operator/forgot-password" className="block text-center text-sm text-primary underline underline-offset-4">
            בקשת קישור חדש
          </Link>
        </div>
      )}
      {linkState === "valid" && (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <NewPasswordFields
            password={password}
            repeat={repeat}
            onPassword={setPassword}
            onRepeat={setRepeat}
          />
          {error && <FormError>{error}</FormError>}
          <Button type="submit" className="h-12 w-full text-base font-bold" disabled={mutation.isPending}>
            {mutation.isPending ? "שומר…" : "שמירת הסיסמה"}
          </Button>
        </form>
      )}
    </OperatorAuthCard>
  );
}
