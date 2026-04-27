/**
 * Contact import parsing: Papa Parse for CSV, header heuristics, BBB-style columns
 * (e.g. Contact Method + Details for email), segmentation fields, and plain pasted rows.
 */
import Papa from "papaparse";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

export type ImportRow = {
  business_name: string;
  email: string;
  website: string;
  primary_type: string;
  types: string;
  outreach_segment: string;
  website_scheme: string;
  reachable: string;
};

const EMPTY_SEGMENTATION: Pick<
  ImportRow,
  "primary_type" | "types" | "outreach_segment" | "website_scheme" | "reachable"
> = {
  primary_type: "",
  types: "",
  outreach_segment: "",
  website_scheme: "",
  reachable: "",
};

export function rowFromParts(
  emailRaw: string,
  business_name = "",
  website = "",
): ImportRow | null {
  const email = emailRaw.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return null;
  return {
    business_name: business_name.trim(),
    email,
    website: website.trim(),
    ...EMPTY_SEGMENTATION,
  };
}

export function mapCsvRow(raw: Record<string, string>): ImportRow | null {
  const norm: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    norm[k.trim().toLowerCase()] = (v ?? "").trim();
  }
  const method = (norm["contact method"] || "").toLowerCase();
  const details = norm["details"] || "";
  const business = norm["business name"] || norm["business_name"] || "";
  const website = norm["website"] || norm["web site"] || "";

  let email = (norm["email"] || "").trim();
  if (method === "email" && details && EMAIL_RE.test(details)) {
    email = details;
  } else if (!email && details && EMAIL_RE.test(details)) {
    email = details;
  }
  if (!EMAIL_RE.test(email)) return null;
  return {
    business_name: business,
    email: email.toLowerCase(),
    website,
    primary_type: norm["primary type"] || norm["primary_type"] || "",
    types: norm["types"] || "",
    outreach_segment: norm["outreach segment"] || norm["outreach_segment"] || "",
    website_scheme: norm["website scheme"] || norm["website_scheme"] || "",
    reachable: norm["reachable"] || "",
  };
}

export function isValidEmail(s: string): boolean {
  return EMAIL_RE.test(s.trim());
}

function firstFieldLooksLikeEmail(line: string): boolean {
  const first = line.split(/[,\t]/)[0]?.trim() ?? "";
  return EMAIL_RE.test(first);
}

/** True if `name` appears as its own column header (comma- or tab-delimited). */
function columnTokenInHeader(line: string, name: string): boolean {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[,\\t])${esc}(\\t|,|$)`, "i").test(line.trim());
}

function firstLineLooksLikeHeader(line: string): boolean {
  if (firstFieldLooksLikeEmail(line)) return false;
  const lower = line.toLowerCase();
  return (
    /\bemail\b/.test(lower) ||
    /\bbusiness\b/.test(lower) ||
    /\bdetails\b/.test(lower) ||
    /\bwebsite\b/.test(lower) ||
    /\bcontact method\b/.test(lower) ||
    /\bprimary type\b/.test(lower) ||
    /\boutreach segment\b/.test(lower) ||
    /\bwebsite scheme\b/.test(lower) ||
    /\breachable\b/.test(lower) ||
    columnTokenInHeader(line, "types")
  );
}

function guessDelimiter(line: string): string {
  const tabs = (line.match(/\t/g) ?? []).length;
  const commas = (line.match(/,/g) ?? []).length;
  return tabs > commas ? "\t" : ",";
}

export type ContactPastePreviewRow = {
  raw: Record<string, string>;
  mapped: ImportRow | null;
};

/** Parse pasted text: BBB-style CSV with headers, or plain rows (email, or email + business [+ website]). */
export function parsePastedContactText(text: string): ContactPastePreviewRow[] {
  const t = text.trim();
  if (!t) return [];

  const firstLine = (t.match(/^[^\r\n]+/)?.[0] ?? "").trim();
  if (firstLineLooksLikeHeader(firstLine)) {
    const parsed = Papa.parse<Record<string, string>>(t, {
      header: true,
      skipEmptyLines: true,
    });
    const rows = parsed.data ?? [];
    return rows.map((raw) => ({ raw, mapped: mapCsvRow(raw) }));
  }

  const delim = guessDelimiter(firstLine);
  const parsed = Papa.parse<string[]>(t, {
    delimiter: delim,
    header: false,
    skipEmptyLines: true,
  });

  const out: ContactPastePreviewRow[] = [];
  for (const row of parsed.data ?? []) {
    const cells = row.map((c) => String(c ?? "").trim());
    if (cells.every((c) => !c)) continue;
    const raw = Object.fromEntries(cells.map((v, i) => [`col${i + 1}`, v]));
    let mapped: ImportRow | null = null;
    if (cells.length >= 3) mapped = rowFromParts(cells[0]!, cells[1]!, cells[2]!);
    else if (cells.length === 2) mapped = rowFromParts(cells[0]!, cells[1]!);
    else if (cells.length === 1) mapped = rowFromParts(cells[0]!);
    out.push({ raw, mapped });
  }
  return out;
}
