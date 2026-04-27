/**
 * GET `/api/t/c/[token]` — verifies signed click token, logs `click` with target URL, redirects 302.
 */
import crypto from "crypto";

import { NextRequest, NextResponse } from "next/server";

import { verifyClickToken } from "@/lib/click-token";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ token: string }> },
) {
  const { token: raw } = await ctx.params;
  const token = decodeURIComponent(raw);
  const verified = verifyClickToken(token);
  if (!verified) {
    return NextResponse.json({ error: "Invalid link" }, { status: 400 });
  }

  const db = getDb();
  const meta = db
    .prepare(`SELECT campaign_id FROM send_queue WHERE delivery_id = ? LIMIT 1`)
    .get(verified.deliveryId) as { campaign_id: string } | undefined;
  db.prepare(
    `INSERT INTO tracking_events (id, delivery_id, campaign_id, type, user_agent, target_url)
     VALUES (?, ?, ?, 'click', ?, ?)`,
  ).run(
    crypto.randomUUID(),
    verified.deliveryId,
    meta?.campaign_id ?? null,
    req.headers.get("user-agent") ?? "",
    verified.url,
  );

  return NextResponse.redirect(verified.url, 302);
}
