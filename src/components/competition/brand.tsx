import type { ReactNode } from "react";

/** Navy band with the event name; used on the entry and operator sign-in screens. */
export function BrandBand({ children }: { children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden bg-ink text-ink-foreground">
      <div
        aria-hidden
        className="absolute -left-10 -top-16 size-56 rotate-12 rounded-[2.5rem] bg-primary/60"
      />
      <div
        aria-hidden
        className="absolute -bottom-10 left-24 size-24 -rotate-12 rounded-3xl bg-highlight"
      />
      <div className="relative mx-auto max-w-md px-5 pb-10 pt-12">
        <p className="text-sm font-medium tracking-wide text-highlight">רוקיז תל אביב</p>
        <h1 className="mt-1 text-4xl font-extrabold leading-tight">
          אליפות מכבי
          <br />
          הפתוחה 2026
        </h1>
        {children}
      </div>
    </header>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
    >
      {children}
    </p>
  );
}
