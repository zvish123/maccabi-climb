import { useMutation } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/competition/brand";
import { OperatorAuthCard } from "@/components/competition/operator-auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { operatorLogin } from "@/lib/operator-auth.functions";
import { applySession } from "@/lib/session";

export const Route = createFileRoute("/operator/login")({
  head: () => ({
    meta: [
      { title: "כניסת מפעיל – אליפות מכבי הפתוחה 2026" },
      { name: "description", content: "כניסה למסך ניהול התחרות." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OperatorLoginPage,
});

function OperatorLoginPage() {
  const navigate = useNavigate();
  const login = useServerFn(operatorLogin);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => login({ data: { username, password } }),
    onSuccess: async (result) => {
      if (result.status === "ok") {
        await applySession(result.session);
        navigate({ to: result.mustChange ? "/admin/setup" : "/admin", replace: true });
      } else if (result.status === "locked") {
        const minutes = Math.ceil(result.seconds / 60);
        setError(`יותר מדי ניסיונות שגויים. הכניסה חסומה לעוד ${minutes} דקות.`);
      } else {
        setError("שם המשתמש או הסיסמה שגויים.");
      }
    },
    onError: () => setError("אין חיבור לשרת. נסו שוב."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("יש למלא שם משתמש וסיסמה.");
      return;
    }
    setError(null);
    mutation.mutate();
  }

  return (
    <OperatorAuthCard title="כניסת מפעיל">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="username">שם משתמש</Label>
          <Input
            id="username"
            dir="ltr"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-12 text-base"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">סיסמה</Label>
          <Input
            id="password"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 text-base"
          />
        </div>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" className="h-12 w-full text-base font-bold" disabled={mutation.isPending}>
          {mutation.isPending ? "נכנס…" : "כניסה"}
        </Button>
        <p className="text-center text-sm">
          <Link to="/operator/forgot-password" className="text-primary underline underline-offset-4">
            שכחתי סיסמה
          </Link>
        </p>
      </form>
    </OperatorAuthCard>
  );
}
