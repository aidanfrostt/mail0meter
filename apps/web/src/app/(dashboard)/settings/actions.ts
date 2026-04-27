"use server";

import { revalidatePath } from "next/cache";

import { getDb } from "@/lib/db";

export async function saveEmailSignature(formData: FormData) {
  const body = String(formData.get("signature") ?? "");
  const bodyHtml = String(formData.get("signature_html") ?? "");
  getDb()
    .prepare(
      `INSERT INTO email_signature (id, body, body_html) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET body = excluded.body, body_html = excluded.body_html`,
    )
    .run(body, bodyHtml);
  revalidatePath("/settings");
  revalidatePath("/campaigns/new");
  revalidatePath("/campaigns");
}
