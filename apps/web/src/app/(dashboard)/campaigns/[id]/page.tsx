import Link from "next/link";
import { notFound } from "next/navigation";

import { getEmailSignature } from "@/lib/composer-signature";
import { formatMailTime } from "@/lib/format-mail-time";
import { getDb } from "@/lib/db";
import { getLinkClickStatsForCampaign } from "@/lib/link-click-stats";

import { LinkClickStatsTable } from "../link-click-stats-table";
import { CampaignDetailPreview } from "../campaign-detail-preview";
import { deleteCampaign } from "../actions";
import { SendNowButton } from "../../queue/send-now-button";

type RecipientRow = {
  email: string;
  business_name: string;
  delivery_id: string;
  status: string;
  sent_at: string | null;
  opens: number;
  clicks: number;
  contact_id: string;
};

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const signature = getEmailSignature();
  const campaign = db
    .prepare(`SELECT id, name, subject, body_text, body_html, created_at FROM campaigns WHERE id = ?`)
    .get(id) as
    | {
        id: string;
        name: string;
        subject: string;
        body_text: string;
        body_html: string | null;
        created_at: string;
      }
    | undefined;

  if (!campaign) notFound();

  const sent = db
    .prepare(`SELECT COUNT(*) AS n FROM send_queue WHERE campaign_id = ? AND status = 'sent'`)
    .get(id) as { n: number };
  const opens = db
    .prepare(
      `SELECT COUNT(DISTINCT te.delivery_id) AS n FROM tracking_events te
       WHERE te.type = 'open' AND (
         te.campaign_id = ?
         OR EXISTS (SELECT 1 FROM send_queue sq WHERE sq.delivery_id = te.delivery_id AND sq.campaign_id = ?)
       )`,
    )
    .get(id, id) as { n: number };
  const clicks = db
    .prepare(
      `SELECT COUNT(DISTINCT te.delivery_id) AS n FROM tracking_events te
       WHERE te.type = 'click' AND (
         te.campaign_id = ?
         OR EXISTS (SELECT 1 FROM send_queue sq WHERE sq.delivery_id = te.delivery_id AND sq.campaign_id = ?)
       )`,
    )
    .get(id, id) as { n: number };

  const pending = db
    .prepare(`SELECT COUNT(*) AS n FROM send_queue WHERE campaign_id = ? AND status = 'pending'`)
    .get(id) as { n: number };

  const recipients = db
    .prepare(
      `SELECT c.id AS contact_id, c.email, c.business_name, sq.delivery_id, sq.status, sq.sent_at,
        (SELECT COUNT(*) FROM tracking_events te WHERE te.delivery_id = sq.delivery_id AND te.type = 'open') AS opens,
        (SELECT COUNT(*) FROM tracking_events te WHERE te.delivery_id = sq.delivery_id AND te.type = 'click') AS clicks
       FROM send_queue sq
       JOIN contacts c ON c.id = sq.contact_id
       WHERE sq.campaign_id = ?
       ORDER BY (sq.sent_at IS NULL), sq.sent_at DESC, sq.scheduled_at DESC`,
    )
    .all(id) as RecipientRow[];

  const seen = new Set<string>();
  const previewContacts: { id: string; email: string; business_name: string }[] = [];
  for (const r of recipients) {
    if (seen.has(r.contact_id)) continue;
    seen.add(r.contact_id);
    previewContacts.push({
      id: r.contact_id,
      email: r.email,
      business_name: r.business_name,
    });
  }

  const openRate = sent.n > 0 ? ((opens.n / sent.n) * 100).toFixed(1) : "—";
  const clickRate = sent.n > 0 ? ((clicks.n / sent.n) * 100).toFixed(1) : "—";

  const linkClickStats = getLinkClickStatsForCampaign(db, id);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/campaigns" className="text-sm text-zinc-600 underline dark:text-zinc-400">
            ← Campaigns
          </Link>
          <h1 className="mt-2 text-xl font-semibold">{campaign.name}</h1>
          <p className="mt-1 font-mono text-sm text-zinc-600 dark:text-zinc-400">{campaign.subject}</p>
          <p className="mt-1 text-xs text-zinc-500">
            Created {formatMailTime(campaign.created_at)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {pending.n > 0 ? (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              {pending.n} pending — use <strong>Send now</strong> on the{" "}
              <Link href="/queue" className="underline">
                Queue
              </Link>{" "}
              to send immediately, or wait until <code className="rounded bg-amber-100 px-0.5 dark:bg-amber-900/50">scheduled_at</code> without force.
            </p>
          ) : null}
          <SendNowButton />
          <form action={deleteCampaign}>
            <input type="hidden" name="id" value={campaign.id} />
            <button type="submit" className="text-sm text-red-600 hover:underline dark:text-red-400">
              Delete campaign
            </button>
          </form>
        </div>
      </div>

      <section className="grid gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <p className="text-xs text-zinc-500">Sent</p>
          <p className="text-lg font-semibold font-mono">{sent.n}</p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Opens (uniq)</p>
          <p className="text-lg font-semibold font-mono">{opens.n}</p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Clicks (uniq)</p>
          <p className="text-lg font-semibold font-mono">{clicks.n}</p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Rates</p>
          <p className="text-sm">
            open {openRate}% · click {clickRate}%
          </p>
        </div>
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Link clicks by URL</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Each distinct destination URL is counted separately (campaign body, HTML body, and HTML signature). Plain
          URLs in the text-only part are not wrapped. Recipients are deduped by send; multiple clicks on the same link
          from the same person increase &quot;Total clicks&quot;.
        </p>
        <LinkClickStatsTable stats={linkClickStats} />
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Email preview</h2>
        <CampaignDetailPreview
          subjectTemplate={campaign.subject}
          bodyText={campaign.body_text}
          bodyHtml={campaign.body_html}
          contacts={previewContacts}
          defaultSignature={signature}
        />
      </section>

      <details className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <summary className="cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Plain text body
        </summary>
        <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-zinc-50 p-3 font-mono text-xs dark:bg-zinc-950">
          {campaign.body_text}
        </pre>
      </details>

      <section className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="border-b border-zinc-200 px-3 py-2 text-sm font-medium dark:border-zinc-800">
          Recipients &amp; results
        </h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Business</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Sent</th>
              <th className="px-3 py-2 font-medium">Opens</th>
              <th className="px-3 py-2 font-medium">Clicks</th>
              <th className="px-3 py-2 font-medium">Delivery</th>
            </tr>
          </thead>
          <tbody>
            {recipients.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-zinc-500">
                  No one queued yet. Create another send from{" "}
                  <Link href="/campaigns/new" className="underline">
                    New campaign
                  </Link>{" "}
                  or add queue rows elsewhere.
                </td>
              </tr>
            ) : (
              recipients.map((r) => (
                <tr key={r.delivery_id} className="border-b border-zinc-100 dark:border-zinc-800">
                  <td className="px-3 py-2">
                    <Link href={`/contacts/${r.contact_id}`} className="underline">
                      {r.email}
                    </Link>
                  </td>
                  <td className="max-w-[140px] truncate px-3 py-2">{r.business_name || "—"}</td>
                  <td className="px-3 py-2">
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">{r.status}</span>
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
      </section>
    </div>
  );
}
