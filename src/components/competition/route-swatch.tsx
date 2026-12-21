import { routeSwatch } from "@/lib/competition";
import { cn } from "@/lib/utils";

export function RouteSwatch({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-label={`צבע ${color}`}
      title={color}
      className={cn("inline-block size-5 shrink-0 rounded-[5px] border border-foreground/25", className)}
      style={{ backgroundColor: routeSwatch(color) }}
    />
  );
}
