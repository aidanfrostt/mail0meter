import Link from "next/link";
import { notFound } from "next/navigation";

import { formatMailTime } from "@/lib/format-mail-time";
import { getDb } from "@/lib/db";

type SendRow = {
  id: string;
  delivery_id: string;
  status: string;
  scheduled_at: string;
  sent_at: string | null;
  campaign_id: string;
  campaign_name: string;
  opens: number;
  clicks: number;
};

export default async function ContactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const contact = db
    .prepare(
      `SELECT id, email, business_name, website, primary_type, types, outreach_segment, website_scheme, reachable, created_at
       FROM contacts WHERE id = ?`,
    )
    .get(id) as
    | {
        id: string;
        email: string;
        business_name: string;
        website: string | null;
        primary_type: string;
        types: string;
        outreach_segment: string;
        website_scheme: string;
        reachable: string;
        created_at: string;
      }
    | undefined;

  if (!contact) notFound();

  const sends = db
    .prepare(
      `SELECT sq.id, sq.delivery_id, sq.status, sq.scheduled_at, sq.sent_at,
              m.id AS campaign_id, m.name AS campaign_name,
              (SELECT COUNT(*) FROM tracking_events te WHERE te.delivery_id = sq.delivery_id AND te.type = 'open') AS opens,
              (SELECT COUNT(*) FROM tracking_events te WHERE te.delivery_id = sq.delivery_id AND te.type = 'click') AS clicks
       FROM send_queue sq
       JOIN campaigns m ON m.id = sq.campaign_id
       WHERE sq.contact_id = ?
       ORDER BY sq.scheduled_at DESC`,
    )
    .all(id) as SendRow[];

  return (
    <div className="space-y-8">
      <div>
        <Link href="/contacts" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          ← Contacts
        </Link>
        <h1 className="mt-2 text-xl font-semibold">{contact.email}</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Contact detail and send history</p>
      </div>

      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Profile</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">Business</dt>
            <dd className="font-medium">{contact.business_name || "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Website</dt>
            <dd className="font-medium break-all">{contact.website || "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Primary type</dt>
            <dd className="font-medium">{contact.primary_type || "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Types</dt>
            <dd className="break-words">{contact.types || "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Outreach segment</dt>
            <dd className="font-medium">{contact.outreach_segment || "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Website scheme</dt>
            <dd className="font-medium">{contact.website_scheme || "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Reachable</dt>
            <dd className="font-medium">{contact.reachable || "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Added</dt>
            <dd>{formatMailTime(contact.created_at)}</dd>
          </div>
        </dl>
      </section>

      <section className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="border-b border-zinc-200 px-3 py-2 text-sm font-medium dark:border-zinc-800">
          Sends &amp; engagement
        </h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 font-medium">Campaign</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Scheduled</th>
              <th className="px-3 py-2 font-medium">Sent</th>
              <th className="px-3 py-2 font-medium">Opens</th>
              <th className="px-3 py-2 font-medium">Clicks</th>
            </tr>
          </thead>
          <tbody>
            {sends.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-zinc-500">
                  Not queued for any campaign yet.
                </td>
              </tr>
            ) : (
              sends.map((s) => (
                <tr key={s.id} className="border-b border-zinc-100 dark:border-zinc-800">
                  <td className="px-3 py-2">
                    <Link
                      href={`/campaigns/${s.campaign_id}`}
                      className="font-medium text-zinc-900 underline dark:text-zinc-100"
                    >
                      {s.campaign_name}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">{s.status}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs">
                    {formatMailTime(s.scheduled_at)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs">
                    {formatMailTime(s.sent_at)}
                  </td>
                  <td className="px-3 py-2 font-mono">{s.opens}</td>
                  <td className="px-3 py-2 font-mono">{s.clicks}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
