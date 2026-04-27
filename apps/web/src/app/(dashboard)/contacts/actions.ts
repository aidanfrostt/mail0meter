"use server";

import { revalidatePath } from "next/cache";

import { CLEAR_ALL_CONTACTS_TOKEN } from "./clear-all-contacts-token";
import { getDb } from "@/lib/db";

export async function deleteContact(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  getDb().prepare(`DELETE FROM contacts WHERE id = ?`).run(id);
  revalidatePath("/contacts");
  revalidatePath("/queue");
  revalidatePath("/campaigns");
}

/** Deletes every contact (cascades their send_queue rows) and prunes orphan tracking_events. */
export async function clearAllContacts(confirmToken: string) {
  if (confirmToken !== CLEAR_ALL_CONTACTS_TOKEN) {
    throw new Error("Confirmation required");
  }
  const db = getDb();
  db.transaction(() => {
    db.prepare(`DELETE FROM contacts`).run();
    db.prepare(
      `DELETE FROM tracking_events WHERE delivery_id NOT IN (SELECT delivery_id FROM send_queue)`,
    ).run();
  })();
  revalidatePath("/contacts");
  revalidatePath("/upload");
  revalidatePath("/queue");
  revalidatePath("/campaigns");
  revalidatePath("/campaigns/new");
}
