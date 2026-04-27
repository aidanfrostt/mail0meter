/** Parse timestamps from DB: ISO with Z/offset, or legacy SQLite `YYYY-MM-DD HH:MM:SS` (UTC). */
function parseMailTimestamp(raw: string): Date {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(s) && !/[Zz]$/.test(s) && !/[+-]\d{2}:?\d{2}$/.test(s)) {
    return new Date(s.replace(" ", "T").replace(/\.\d+$/, "") + "Z");
  }
  return new Date(s);
}

/** Human-readable local time for mail UI (no seconds). */
export function formatMailTime(value: string | null | undefined): string {
  if (value == null || !String(value).trim()) return "—";
  const d = parseMailTimestamp(String(value));
  if (Number.isNaN(d.getTime())) return String(value).trim();
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
