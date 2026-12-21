// The operator sets opening and closing times in Israel time, whatever the device's time zone.
const ZONE = "Asia/Jerusalem";

function partsInIsrael(date: Date): Record<string, number> {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const out: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return out;
}

const pad = (n: number | undefined) => String(n ?? 0).padStart(2, "0");

/** ISO timestamp → value for a datetime-local input, shown in Israel time. */
export function toIsraelInput(iso: string | null): string {
  if (!iso) return "";
  const p = partsInIsrael(new Date(iso));
  return `${p["year"]}-${pad(p["month"])}-${pad(p["day"])}T${pad(p["hour"])}:${pad(p["minute"])}`;
}

/** Value of a datetime-local input, read as Israel time → ISO timestamp. */
export function fromIsraelInput(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match;
  const wanted = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = partsInIsrael(new Date(guess));
    const shown = Date.UTC(
      p["year"] ?? 0,
      (p["month"] ?? 1) - 1,
      p["day"] ?? 1,
      p["hour"] ?? 0,
      p["minute"] ?? 0,
    );
    guess += wanted - shown;
  }
  return new Date(guess).toISOString();
}

export function formatIsrael(iso: string | null): string {
  if (!iso) return "לא נקבע";
  return new Intl.DateTimeFormat("he-IL", {
    timeZone: ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}
