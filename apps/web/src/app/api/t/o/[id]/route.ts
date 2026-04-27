/**
 * GET `/api/t/o/[deliveryId]` — returns a 1×1 PNG and appends an `open` row to `tracking_events`.
 */
import crypto from "crypto";

import { NextRequest, NextResponse } from "next/server";

import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 1×1 transparent PNG */
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: deliveryId } = await ctx.params;
  const db = getDb();
  const meta = db
    .prepare(`SELECT campaign_id FROM send_queue WHERE delivery_id = ? LIMIT 1`)
    .get(deliveryId) as { campaign_id: string } | undefined;
  db.prepare(
    `INSERT INTO tracking_events (id, delivery_id, campaign_id, type, user_agent, target_url)
     VALUES (?, ?, ?, 'open', ?, NULL)`,
  ).run(
    crypto.randomUUID(),
    deliveryId,
    meta?.campaign_id ?? null,
    req.headers.get("user-agent") ?? "",
  );
  return new NextResponse(PIXEL, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}
