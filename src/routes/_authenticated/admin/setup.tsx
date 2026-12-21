import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/competition/brand";
import {
  NewPasswordFields,
  passwordProblem,
} from "@/components/competition/new-password-fields";
import { OperatorAuthCard } from "@/components/competition/operator-auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { operatorCompleteSetup } from "@/lib/operator-auth.functions";
import { applySession } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/admin/setup")({
  head: () => ({
    meta: [
      { title: "הגדרת סיסמה ומייל – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "החלפת הסיסמה הראשונית והגדרת מייל לשחזור." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const completeSetup = useServerFn(operatorCompleteSetup);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [email, setEmail] = useState("");
  const [emailRepeat, setEmailRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => completeSetup({ data: { password, email: email.trim() } }),
    onSuccess: async (result) => {
      if (result.status === "weak_password") {
        setError("הסיסמה הזו מופיעה ברשימות של סיסמאות נפוצות או שדלפו. בחרו סיסמה אחרת.");
        return;
      }
      await applySession(result.session);
      await queryClient.invalidateQueries({ queryKey: ["operator-state"] });
      navigate({ to: "/admin", replace: true });
    },
    onError: () => setError("השמירה נכשלה. בחרו סיסמה אחרת ונסו שוב."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(password, repeat);
    if (problem) return setError(problem);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("יש להזין כתובת מייל תקינה.");
    if (email.trim().toLowerCase() !== emailRepeat.trim().toLowerCase()) {
      return setError("שתי כתובות המייל אינן זהות.");
    }
    setError(null);
    mutation.mutate();
  }

  return (
    <OperatorAuthCard title="כניסה ראשונה: סיסמה ומייל">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-muted-foreground">
          לפני שממשיכים יש להחליף את הסיסמה הראשונית ולהגדיר כתובת מייל. לכתובת הזו יישלח קישור
          לשחזור סיסמה, ולכן מקלידים אותה פעמיים.
        </p>
        <NewPasswordFields
          password={password}
          repeat={repeat}
          onPassword={setPassword}
          onRepeat={setRepeat}
        />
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
        <div className="space-y-2">
          <Label htmlFor="email-repeat">הקלדה חוזרת של המייל</Label>
          <Input
            id="email-repeat"
            type="email"
            dir="ltr"
            autoComplete="off"
            value={emailRepeat}
            onChange={(e) => setEmailRepeat(e.target.value)}
            className="h-12 text-base"
          />
        </div>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" className="h-12 w-full text-base font-bold" disabled={mutation.isPending}>
          {mutation.isPending ? "שומר…" : "שמירה והמשך"}
        </Button>
      </form>
    </OperatorAuthCard>
  );
}
