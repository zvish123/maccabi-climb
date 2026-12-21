import { Link } from "@tanstack/react-router";
import { ListChecks, LogOut, PencilLine } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useSignOut } from "@/hooks/use-sign-out";
import { CATEGORY_LABELS, type Category, type CompetitionStatus } from "@/lib/competition";
import { cn } from "@/lib/utils";

const STATUS_TEXT: Record<CompetitionStatus, string> = {
  not_open: "התחרות טרם נפתחה",
  open: "התחרות פתוחה",
  closed: "התחרות הסתיימה",
};

export function StatusPill({ status }: { status: CompetitionStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
        status === "open" && "bg-success text-success-foreground",
        status === "not_open" && "bg-warning text-warning-foreground",
        status === "closed" && "bg-muted-foreground text-background",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {STATUS_TEXT[status]}
    </span>
  );
}

export function CompetitorShell({
  name,
  category,
  status,
  children,
}: {
  name: string;
  category: Category;
  status: CompetitionStatus;
  children: ReactNode;
}) {
  const signOut = useSignOut("/");
  const tab =
    "flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold text-muted-foreground";
  const activeTab = { className: cn(tab, "text-primary") };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="bg-ink text-ink-foreground">
        <div className="mx-auto grid max-w-md grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-bold leading-tight">{name}</p>
            <p className="truncate text-xs text-ink-foreground/70">{CATEGORY_LABELS[category]}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            className="shrink-0 text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground"
          >
            <LogOut />
            התנתקות
          </Button>
        </div>
        <div className="mx-auto max-w-md px-4 pb-3">
          <StatusPill status={status} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-24 pt-4">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-card">
        <div className="mx-auto flex max-w-md">
          <Link to="/compete" className={tab} activeProps={activeTab}>
            <PencilLine className="size-5" />
            הזנת תוצאה
          </Link>
          <Link to="/my-results" className={tab} activeProps={activeTab}>
            <ListChecks className="size-5" />
            התוצאות שלי
          </Link>
        </div>
      </nav>
    </div>
  );
}

export function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
      טוען…
    </div>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <p className="text-lg font-semibold">הטעינה נכשלה</p>
      <p className="text-sm text-muted-foreground">בדקו את הקליטה ונסו שוב.</p>
      <Button onClick={onRetry} className="h-12 px-8 text-base">
        נסה שוב
      </Button>
    </div>
  );
}
