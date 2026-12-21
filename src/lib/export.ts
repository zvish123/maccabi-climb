// Builds the downloadable results files in the browser from rows the server already ranked.
// The rows never contain ID numbers.
import { CATEGORY_LABELS } from "./competition";
import type { Leaderboard } from "./operator.server";

type Cell = string | number | null;

const HEADER: string[] = [
  "מיקום",
  "שם מלא",
  ...[1, 2, 3, 4].flatMap((n) => [`מסלול ${n}`, `ניקוד ${n}`, `ניסיונות ${n}`]),
  "ניקוד מצטבר",
  "סך הניסיונות",
];

function boardRows(board: Leaderboard): Cell[][] {
  return board.rows.map((row) => {
    const cells: Cell[] = [row.rank, row.fullName];
    for (let i = 0; i < 4; i++) {
      const counted = row.counted[i];
      cells.push(counted?.routeNumber ?? null, counted?.points ?? null, counted?.attempts ?? null);
    }
    cells.push(row.totalPoints, row.totalAttempts);
    return cells;
  });
}

function csvCell(value: Cell): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV in UTF-8 with a BOM so Excel shows the Hebrew correctly. */
export function buildCsv(boards: readonly Leaderboard[]): Blob {
  const many = boards.length > 1;
  const lines: string[] = [(many ? ["קטגוריה", ...HEADER] : HEADER).map(csvCell).join(",")];
  for (const board of boards) {
    for (const row of boardRows(board)) {
      const cells = many ? [CATEGORY_LABELS[board.category], ...row] : row;
      lines.push(cells.map(csvCell).join(","));
    }
  }
  return new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
}

export async function buildXlsx(boards: readonly Leaderboard[]): Promise<Blob> {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const columns = HEADER.map((_, index) => ({ width: index === 1 ? 26 : 12 }));
  const sheets = boards.map((board) => ({
    sheet: CATEGORY_LABELS[board.category],
    rightToLeft: true,
    stickyRowsCount: 1,
    columns,
    data: [
      HEADER.map((value) => ({ value, fontWeight: "bold" as const })),
      ...boardRows(board).map((row) => row.map((value) => (value === null ? null : { value }))),
    ],
  }));
  return writeExcelFile(sheets).toBlob();
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
