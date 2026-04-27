import Link from "next/link";

import { getDb } from "@/lib/db";

import { deleteCampaign } from "./actions";

type CampaignRow = {
  id: string;
  name: string;
  subject: string;
  created_at: string;
  sent: number;
  opens: number;
  clicks: number;
};

export default function CampaignsPage() {
  const db = getDb();
  const campaigns = db
    .prepare(
      `SELECT c.id, c.name, c.subject, c.created_at,
        (SELECT COUNT(*) FROM send_queue sq WHERE sq.campaign_id = c.id AND sq.status = 'sent') AS sent,
        (SELECT COUNT(DISTINCT te.delivery_id) FROM tracking_events te
          WHERE te.type = 'open' AND (
            te.campaign_id = c.id
            OR EXISTS (SELECT 1 FROM send_queue sq2 WHERE sq2.delivery_id = te.delivery_id AND sq2.campaign_id = c.id)
          )) AS opens,
        (SELECT COUNT(DISTINCT te.delivery_id) FROM tracking_events te
          WHERE te.type = 'click' AND (
            te.campaign_id = c.id
            OR EXISTS (SELECT 1 FROM send_queue sq2 WHERE sq2.delivery_id = te.delivery_id AND sq2.campaign_id = c.id)
          )) AS clicks
       FROM campaigns c
       ORDER BY c.created_at DESC`,
    )
    .all() as CampaignRow[];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Campaigns</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Use merge tags <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">{"{{business_name}}"}</code>{" "}
            and <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">{"{{email}}"}</code>. Create a campaign
            to preview the message, pick contacts, and schedule sends.
          </p>
        </div>
        <Link
          href="/campaigns/new"
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Create campaign
        </Link>
      </div>

      <section className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Subject</th>
              <th className="px-3 py-2 font-medium">Sent</th>
              <th className="px-3 py-2 font-medium">Opens</th>
              <th className="px-3 py-2 font-medium">Clicks</th>
              <th className="px-3 py-2 font-medium">Rates</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {campaigns.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-zinc-500">
                  No campaigns yet.{" "}
                  <Link href="/campaigns/new" className="underline">
                    Create one
                  </Link>
                  .
                </td>
              </tr>
            ) : (
              campaigns.map((c) => {
                const openRate = c.sent > 0 ? ((c.opens / c.sent) * 100).toFixed(1) : "—";
                const clickRate = c.sent > 0 ? ((c.clicks / c.sent) * 100).toFixed(1) : "—";
                return (
                  <tr key={c.id} className="border-b border-zinc-100 dark:border-zinc-800">
                    <td className="px-3 py-2 font-medium">{c.name}</td>
                    <td className="max-w-[200px] truncate px-3 py-2">{c.subject}</td>
                    <td className="px-3 py-2 font-mono">{c.sent}</td>
                    <td className="px-3 py-2 font-mono">{c.opens}</td>
                    <td className="px-3 py-2 font-mono">{c.clicks}</td>
                    <td className="px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400">
                      open {openRate}% · click {clickRate}%
                    </td>
                    <td className="space-x-2 px-3 py-2 text-right whitespace-nowrap">
                      <Link href={`/campaigns/${c.id}`} className="text-zinc-700 underline dark:text-zinc-300">
                        View
                      </Link>
                      <form action={deleteCampaign} className="inline">
                        <input type="hidden" name="id" value={c.id} />
                        <button type="submit" className="text-red-600 hover:underline dark:text-red-400">
                          Delete
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
