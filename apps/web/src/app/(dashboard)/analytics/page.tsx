import Link from "next/link";

import { formatMailTime } from "@/lib/format-mail-time";
import { getDb } from "@/lib/db";
import { getLinkClickStatsForCampaign } from "@/lib/link-click-stats";

import { LinkClickStatsTable } from "../campaigns/link-click-stats-table";

type CampaignAgg = {
  id: string;
  name: string;
  sent: number;
  opens: number;
  clicks: number;
};

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string }>;
}) {
  const sp = await searchParams;
  const campaignId = (sp.campaign ?? "").trim();

  const db = getDb();
  const campaigns = db
    .prepare(
      `SELECT c.id, c.name,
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
    .all() as CampaignAgg[];

  const drill =
    campaignId.length > 0
      ? (db.prepare(`SELECT name FROM campaigns WHERE id = ?`).get(campaignId) as { name: string } | undefined)
      : undefined;

  type DrillRow = {
    contact_id: string;
    email: string;
    business_name: string;
    delivery_id: string;
    status: string;
    sent_at: string | null;
    opens: number;
    clicks: number;
  };

  const drillRows: DrillRow[] | undefined =
    drill && campaignId.length > 0
      ? (db
          .prepare(
            `SELECT c.id AS contact_id, c.email, c.business_name, sq.delivery_id, sq.status, sq.sent_at,
          (SELECT COUNT(*) FROM tracking_events te WHERE te.delivery_id = sq.delivery_id AND te.type = 'open') AS opens,
          (SELECT COUNT(*) FROM tracking_events te WHERE te.delivery_id = sq.delivery_id AND te.type = 'click') AS clicks
         FROM send_queue sq
         JOIN contacts c ON c.id = sq.contact_id
         WHERE sq.campaign_id = ?
         ORDER BY (sq.sent_at IS NULL), sq.sent_at DESC, sq.scheduled_at DESC`,
          )
          .all(campaignId) as DrillRow[])
      : undefined;

  const linkClickStats =
    drill && campaignId.length > 0 ? getLinkClickStatsForCampaign(db, campaignId) : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Analytics</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Per-campaign sends, unique opens/clicks (by delivery), and rates. Drill into a campaign for per-recipient
          activity. Opens and clicks hit your public <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">TRACKER_BASE_URL</code>{" "}
          (same value used when the message was sent); localhost links in sent mail will not record when the recipient
          opens elsewhere. Clicks require <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">CLICK_SIGNING_SECRET</code>{" "}
          unchanged since send.
        </p>
      </div>

      <section className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 font-medium">Campaign</th>
              <th className="px-3 py-2 font-medium">Sent</th>
              <th className="px-3 py-2 font-medium">Opens (uniq)</th>
              <th className="px-3 py-2 font-medium">Clicks (uniq)</th>
              <th className="px-3 py-2 font-medium">Open %</th>
              <th className="px-3 py-2 font-medium">Click %</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {campaigns.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-zinc-500">
                  No campaigns yet.
                </td>
              </tr>
            ) : (
              campaigns.map((c) => {
                const openRate = c.sent > 0 ? ((c.opens / c.sent) * 100).toFixed(1) : "—";
                const clickRate = c.sent > 0 ? ((c.clicks / c.sent) * 100).toFixed(1) : "—";
                return (
                  <tr key={c.id} className="border-b border-zinc-100 dark:border-zinc-800">
                    <td className="px-3 py-2 font-medium">
                      <Link href={`/campaigns/${c.id}`} className="text-zinc-900 underline dark:text-zinc-50">
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2 font-mono">{c.sent}</td>
                    <td className="px-3 py-2 font-mono">{c.opens}</td>
                    <td className="px-3 py-2 font-mono">{c.clicks}</td>
                    <td className="px-3 py-2">{openRate}</td>
                    <td className="px-3 py-2">{clickRate}</td>
                    <td className="space-x-2 px-3 py-2 text-right whitespace-nowrap">
                      <Link
                        href={`/analytics?campaign=${encodeURIComponent(c.id)}`}
                        className="text-zinc-700 underline dark:text-zinc-300"
                      >
                        Drill-down
                      </Link>
                      <Link href={`/campaigns/${c.id}`} className="text-zinc-500 underline dark:text-zinc-400">
                        Campaign
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      {campaignId && drill ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              Recipients — <span className="text-zinc-600 dark:text-zinc-400">{drill.name}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/campaigns/${encodeURIComponent(campaignId)}`}
                className="text-sm font-medium text-zinc-900 underline dark:text-zinc-100"
              >
                Campaign page
              </Link>
              <Link href="/analytics" className="text-sm text-zinc-600 underline dark:text-zinc-400">
                Clear filter
              </Link>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
                <tr>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">Business</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Sent at</th>
                  <th className="px-3 py-2 font-medium">Opens</th>
                  <th className="px-3 py-2 font-medium">Clicks</th>
                  <th className="px-3 py-2 font-medium">Delivery</th>
                </tr>
              </thead>
              <tbody>
                {(drillRows ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-zinc-500">
                      No queue rows for this campaign yet.
                    </td>
                  </tr>
                ) : (
                  (drillRows ?? []).map((r) => (
                    <tr key={r.delivery_id} className="border-b border-zinc-100 dark:border-zinc-800">
                      <td className="px-3 py-2">
                        <Link href={`/contacts/${r.contact_id}`} className="underline">
                          {r.email}
                        </Link>
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2">{r.business_name || "—"}</td>
                      <td className="px-3 py-2">
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">
                          {r.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs">
                        {formatMailTime(r.sent_at)}
                      </td>
                      <td className="px-3 py-2 font-mono">{r.opens}</td>
                      <td className="px-3 py-2 font-mono">{r.clicks}</td>
                      <td className="max-w-[100px] truncate px-3 py-2 font-mono text-xs">{r.delivery_id}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Link clicks by URL</h3>
            <p className="mt-1 text-xs text-zinc-500">
              Each destination (body, HTML body, HTML signature) is tracked separately. Recipients are listed when the
              send queue row still links to the contact.
            </p>
            <LinkClickStatsTable stats={linkClickStats} />
          </div>
        </section>
      ) : campaignId ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">Unknown campaign id.</p>
      ) : null}
    </div>
  );
}
