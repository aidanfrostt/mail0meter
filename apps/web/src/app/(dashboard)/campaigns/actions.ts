"use server";

import crypto from "crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getDb } from "@/lib/db";

export type CreateCampaignInput = {
  name: string;
  subject: string;
  body_text: string;
  body_html: string | null;
  contactIds: string[];
  scheduledAt: string;
};

export async function createCampaignAndEnqueue(input: CreateCampaignInput) {
  const name = input.name.trim();
  const subject = input.subject.trim();
  const body_text = input.body_text;
  const body_html = input.body_html?.trim() ? input.body_html.trim() : null;
  if (!name || !subject || !body_text) {
    throw new Error("Name, subject, and body are required");
  }
  const contactIds = [...new Set(input.contactIds.map((id) => id.trim()).filter(Boolean))];
  if (!contactIds.length) {
    throw new Error("Select at least one contact");
  }
  const when = new Date(input.scheduledAt);
  if (Number.isNaN(when.getTime())) {
    throw new Error("Invalid schedule time");
  }
  const iso = when.toISOString();
  const db = getDb();

  const placeholders = contactIds.map(() => "?").join(",");
  const found = db
    .prepare(`SELECT id FROM contacts WHERE id IN (${placeholders})`)
    .all(...contactIds) as { id: string }[];
  if (found.length !== contactIds.length) {
    throw new Error("One or more contacts are invalid or no longer exist");
  }

  const campaignId = crypto.randomUUID();

  const run = db.transaction(() => {
    db.prepare(
      `INSERT INTO campaigns (id, name, subject, body_text, body_html)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(campaignId, name, subject, body_text, body_html);
    const ins = db.prepare(
      `INSERT OR IGNORE INTO send_queue (id, contact_id, campaign_id, scheduled_at, status, delivery_id)
       VALUES (?, ?, ?, ?, 'pending', ?)`,
    );
    for (const cid of contactIds) {
      ins.run(crypto.randomUUID(), cid, campaignId, iso, crypto.randomUUID());
    }
  });
  run();

  revalidatePath("/campaigns");
  revalidatePath("/campaigns/new");
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/queue");
  revalidatePath("/analytics");
  revalidatePath("/contacts");
  redirect(`/campaigns/${campaignId}`);
}

export async function deleteCampaign(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  getDb().prepare(`DELETE FROM campaigns WHERE id = ?`).run(id);
  revalidatePath("/campaigns");
  revalidatePath("/queue");
  revalidatePath("/analytics");
  revalidatePath("/contacts");
}
