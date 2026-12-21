import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { BrandBand } from "./brand";

export function OperatorAuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <BrandBand>
        <p className="mt-3 text-sm text-ink-foreground/80">מסך המפעיל</p>
      </BrandBand>
      <main className="mx-auto -mt-5 max-w-md px-4 pb-10">
        <div className="relative space-y-4 rounded-2xl border bg-card p-5 shadow-lg">
          <h2 className="text-xl font-bold">{title}</h2>
          {children}
        </div>
        <p className="mt-6 text-center text-sm">
          <Link to="/" className="font-medium text-muted-foreground underline underline-offset-4">
            כניסת מתחרים
          </Link>
        </p>
      </main>
    </div>
  );
}
