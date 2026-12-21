import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSignOut } from "@/hooks/use-sign-out";
import { STATUS_LABELS, competitionStatus } from "@/lib/competition";
import { operatorStateOptions, settingsOptions } from "@/lib/operator-state";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context, location }) => {
    const state = await context.queryClient.fetchQuery(operatorStateOptions(context.userId));
    if (!state.isAdmin) throw redirect({ to: "/operator/login" });
    const onSetup = location.pathname.replace(/\/$/, "") === "/admin/setup";
    // Until the initial password is replaced, no other operator screen opens.
    if (state.mustChange && !onSetup) throw redirect({ to: "/admin/setup" });
    if (!state.mustChange && onSetup) throw redirect({ to: "/admin" });
    return { mustChange: state.mustChange };
  },
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "טבלת תוצאות", exact: true },
  { to: "/admin/competitors", label: "מתחרים", exact: false },
  { to: "/admin/competition", label: "פתיחה וסגירה", exact: false },
  { to: "/admin/log", label: "יומן שינויים", exact: false },
] as const;

function AdminLayout() {
  const { mustChange } = Route.useRouteContext();
  const signOut = useSignOut("/operator/login");
  const settings = useQuery({ ...settingsOptions, enabled: !mustChange });

  if (mustChange) return <Outlet />;

  const status = settings.data
    ? competitionStatus(settings.data.opensAt, settings.data.closesAt)
    : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-ink text-ink-foreground">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <p className="truncate font-display text-lg font-extrabold">אליפות מכבי הפתוחה 2026</p>
            {status && (
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold",
                  status === "open" && "bg-success text-success-foreground",
                  status === "not_open" && "bg-warning text-warning-foreground",
                  status === "closed" && "bg-ink-foreground/25 text-ink-foreground",
                )}
              >
                התחרות {STATUS_LABELS[status]}
              </span>
            )}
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
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              className="whitespace-nowrap rounded-t-lg px-4 py-2.5 text-sm font-semibold text-ink-foreground/75"
              activeProps={{
                className:
                  "whitespace-nowrap rounded-t-lg px-4 py-2.5 text-sm font-bold bg-background text-foreground",
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
