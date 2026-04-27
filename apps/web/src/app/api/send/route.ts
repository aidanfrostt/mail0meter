/**
 * POST `/api/send` — sends pending `send_queue` rows via Gmail. Query `?force=1` skips
 * the scheduled_at window (manual “send now”).
 */
import { NextResponse } from "next/server";

import { mergeTemplate, buildRfc822, prepareBodies, toGmailRaw } from "@/lib/build-mail";
import { getEmailSignature } from "@/lib/composer-signature";
import { getDb } from "@/lib/db";
import { getGmailClient } from "@/lib/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type QueueRow = {
  id: string;
  delivery_id: string;
  to_email: string;
  business_name: string;
  subject: string;
  body_text: string;
  body_html: string | null;
};

export async function POST(request: Request) {
  let gmail: Awaited<ReturnType<typeof getGmailClient>>["gmail"];
  let fromEmail: string;
  try {
    const g = await getGmailClient();
    gmail = g.gmail;
    fromEmail = g.fromEmail;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }
  const db = getDb();
  const signature = getEmailSignature();
  const now = new Date().toISOString();
  const force = new URL(request.url).searchParams.get("force") === "1";

  const base = `SELECT sq.id, sq.delivery_id, c.email AS to_email, c.business_name,
              camp.subject, camp.body_text, camp.body_html
       FROM send_queue sq
       JOIN contacts c ON c.id = sq.contact_id
       JOIN campaigns camp ON camp.id = sq.campaign_id
       WHERE sq.status = 'pending'`;
  const rows = (
    force
      ? db.prepare(`${base} ORDER BY sq.scheduled_at ASC LIMIT 25`).all()
      : db.prepare(`${base} AND sq.scheduled_at <= ? ORDER BY sq.scheduled_at ASC LIMIT 25`).all(now)
  ) as QueueRow[];

  let sent = 0;
  const errors: string[] = [];

  for (const row of rows) {
    db.prepare(`UPDATE send_queue SET status = 'sending' WHERE id = ?`).run(row.id);
    try {
      const vars = { business_name: row.business_name || "", email: row.to_email };
      const subject = mergeTemplate(row.subject, vars);
      const { text, html } = prepareBodies(row.body_text, row.body_html, row.delivery_id, vars, signature);
      const rfc = buildRfc822({
        from: fromEmail,
        to: row.to_email,
        subject,
        text,
        html,
      });
      await gmail.users.messages.send({
        userId: "me",
        requestBody: { raw: toGmailRaw(rfc) },
      });
      const sentAt = new Date().toISOString();
      db.prepare(`UPDATE send_queue SET status = 'sent', sent_at = ?, last_error = NULL WHERE id = ?`).run(
        sentAt,
        row.id,
      );
      sent += 1;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(msg);
      db.prepare(
        `UPDATE send_queue SET status = 'failed', last_error = ?, attempt_count = attempt_count + 1 WHERE id = ?`,
      ).run(msg, row.id);
    }
  }

  return NextResponse.json({
    ok: true,
    forced: force,
    due: rows.length,
    sent,
    errors: errors.slice(0, 5),
  });
}
