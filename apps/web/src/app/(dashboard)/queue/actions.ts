"use server";

import { revalidatePath } from "next/cache";

import { getDb } from "@/lib/db";

export async function deleteQueueItem(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  getDb().prepare(`DELETE FROM send_queue WHERE id = ? AND status = 'pending'`).run(id);
  revalidatePath("/queue");
  revalidatePath("/contacts");
  revalidatePath("/campaigns");
  revalidatePath("/analytics");
}
