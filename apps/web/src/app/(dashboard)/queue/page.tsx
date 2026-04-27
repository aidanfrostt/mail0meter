import Link from "next/link";

import { formatMailTime } from "@/lib/format-mail-time";
import { getDb } from "@/lib/db";

import { deleteQueueItem } from "./actions";
import { SendNowButton } from "./send-now-button";

export default function QueuePage() {
  const db = getDb();
  const queue = db
    .prepare(
      `SELECT q.id, q.scheduled_at, q.status, q.sent_at, q.delivery_id, q.last_error,
              c.email AS contact_email, m.name AS campaign_name
       FROM send_queue q
       JOIN contacts c ON c.id = q.contact_id
       JOIN campaigns m ON m.id = q.campaign_id
       ORDER BY q.scheduled_at DESC
       LIMIT 200`,
    )
    .all() as {
    id: string;
    scheduled_at: string;
    status: string;
    sent_at: string | null;
    delivery_id: string;
    last_error: string | null;
    contact_email: string;
    campaign_name: string;
  }[];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Queue</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Monitor scheduled and sent messages. <strong>Send now</strong> sends up to 25{" "}
            <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">pending</code> rows immediately, even if{" "}
            <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">scheduled_at</code> is still in the future (
            <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">POST /api/send?force=1</code>). To add new
            sends, create a campaign with recipients on{" "}
            <Link href="/campaigns/new" className="font-medium underline">
              New campaign
            </Link>
            .
          </p>
        </div>
        <SendNowButton />
      </div>

      <section className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 font-medium">When</th>
              <th className="px-3 py-2 font-medium">Contact</th>
              <th className="px-3 py-2 font-medium">Campaign</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Delivery</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {queue.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-zinc-500">
                  Queue is empty.{" "}
                  <Link href="/campaigns/new" className="underline">
                    Create a campaign
                  </Link>{" "}
                  to enqueue sends.
                </td>
              </tr>
            ) : (
              queue.map((q) => (
                <tr key={q.id} className="border-b border-zinc-100 dark:border-zinc-800">
                  <td className="px-3 py-2 text-xs leading-snug">
                    <div>
                      <span className="text-zinc-500">Scheduled </span>
                      {formatMailTime(q.scheduled_at)}
                    </div>
                    {q.sent_at ? (
                      <div className="mt-0.5">
                        <span className="text-zinc-500">Sent </span>
                        {formatMailTime(q.sent_at)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">{q.contact_email}</td>
                  <td className="px-3 py-2">{q.campaign_name}</td>
                  <td className="px-3 py-2">
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">{q.status}</span>
                    {q.last_error ? (
                      <span className="mt-1 block max-w-xs truncate text-xs text-red-600" title={q.last_error}>
                        {q.last_error}
                      </span>
                    ) : null}
                  </td>
                  <td className="max-w-[120px] truncate px-3 py-2 font-mono text-xs">{q.delivery_id}</td>
                  <td className="px-3 py-2 text-right">
                    {q.status === "pending" ? (
                      <form action={deleteQueueItem}>
                        <input type="hidden" name="id" value={q.id} />
                        <button type="submit" className="text-red-600 hover:underline dark:text-red-400">
                          Remove
                        </button>
                      </form>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
