import { getDb } from "@/lib/db";

export type SavedSignature = { plain: string; html: string };

export function getEmailSignature(): SavedSignature {
  const row = getDb()
    .prepare(`SELECT body, body_html FROM email_signature WHERE id = 1`)
    .get() as { body: string; body_html: string } | undefined;
  return { plain: row?.body ?? "", html: row?.body_html ?? "" };
}
