"use server";

import crypto from "crypto";

import { revalidatePath } from "next/cache";

import type { ImportRow } from "@/lib/csv-map";
import { isValidEmail } from "@/lib/csv-map";
import { getDb } from "@/lib/db";

export type { ImportRow } from "@/lib/csv-map";

const MAX_SHORT = 2000;
const MAX_TYPES = 10000;

function clipImportRow(r: ImportRow): ImportRow {
  return {
    business_name: (r.business_name || "").slice(0, MAX_SHORT),
    email: r.email.trim().toLowerCase(),
    website: (r.website || "").slice(0, MAX_SHORT),
    primary_type: (r.primary_type || "").slice(0, MAX_SHORT),
    types: (r.types || "").slice(0, MAX_TYPES),
    outreach_segment: (r.outreach_segment || "").slice(0, MAX_SHORT),
    website_scheme: (r.website_scheme || "").slice(0, 64),
    reachable: (r.reachable || "").slice(0, MAX_SHORT),
  };
}

export async function importContacts(rows: ImportRow[]) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("No rows to import");
  }
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO contacts (id, business_name, email, website, primary_type, types, outreach_segment, website_scheme, reachable)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET
       business_name = excluded.business_name,
       website = excluded.website,
       primary_type = excluded.primary_type,
       types = excluded.types,
       outreach_segment = excluded.outreach_segment,
       website_scheme = excluded.website_scheme,
       reachable = excluded.reachable`,
  );
  const run = db.transaction((list: ImportRow[]) => {
    const seen = new Set<string>();
    const deduped: ImportRow[] = [];
    for (const r of list) {
      const email = r.email.trim().toLowerCase();
      if (!isValidEmail(email) || seen.has(email)) continue;
      seen.add(email);
      deduped.push(clipImportRow(r));
    }
    let n = 0;
    for (const r of deduped) {
      stmt.run(
        crypto.randomUUID(),
        r.business_name,
        r.email,
        r.website || null,
        r.primary_type,
        r.types,
        r.outreach_segment,
        r.website_scheme,
        r.reachable,
      );
      n += 1;
    }
    return n;
  });
  const imported = run(rows);
  revalidatePath("/upload");
  revalidatePath("/queue");
  revalidatePath("/contacts");
  revalidatePath("/campaigns/new");
  return { imported };
}
