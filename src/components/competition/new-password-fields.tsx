import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_OPERATOR_PASSWORD } from "@/lib/competition";

export function passwordProblem(password: string, repeat: string): string | null {
  if (password.length < MIN_OPERATOR_PASSWORD) {
    return `הסיסמה חייבת להכיל לפחות ${MIN_OPERATOR_PASSWORD} תווים.`;
  }
  if (password !== repeat) return "שתי הסיסמאות אינן זהות.";
  return null;
}

export function NewPasswordFields({
  password,
  repeat,
  onPassword,
  onRepeat,
}: {
  password: string;
  repeat: string;
  onPassword: (value: string) => void;
  onRepeat: (value: string) => void;
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="new-password">סיסמה חדשה</Label>
        <Input
          id="new-password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={password}
          onChange={(e) => onPassword(e.target.value)}
          className="h-12 text-base"
        />
        <p className="text-xs text-muted-foreground">לפחות {MIN_OPERATOR_PASSWORD} תווים.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="repeat-password">הקלדה חוזרת של הסיסמה</Label>
        <Input
          id="repeat-password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => onRepeat(e.target.value)}
          className="h-12 text-base"
        />
      </div>
    </>
  );
}
