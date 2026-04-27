import Link from "next/link";

import { formatMailTime } from "@/lib/format-mail-time";
import { getDb } from "@/lib/db";

import { deleteContact } from "./actions";
import { ClearAllContactsButton } from "./clear-all-contacts-button";

type ContactRow = {
  id: string;
  email: string;
  business_name: string;
  website: string | null;
  primary_type: string;
  outreach_segment: string;
  created_at: string;
  sent_count: number;
  opened_deliveries: number;
  clicked_deliveries: number;
  last_sent_at: string | null;
};

type Search = { primary_type?: string; outreach_segment?: string };

export default async function ContactsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const typeFilter = (sp.primary_type ?? "").trim();
  const segmentFilter = (sp.outreach_segment ?? "").trim();

  const db = getDb();
  const distinctTypes = db
    .prepare(
      `SELECT DISTINCT primary_type AS v FROM contacts WHERE primary_type != '' ORDER BY primary_type COLLATE NOCASE`,
    )
    .all() as { v: string }[];
  const distinctSegments = db
    .prepare(
      `SELECT DISTINCT outreach_segment AS v FROM contacts WHERE outreach_segment != '' ORDER BY outreach_segment COLLATE NOCASE`,
    )
    .all() as { v: string }[];

  const where: string[] = ["1=1"];
  const params: string[] = [];
  if (typeFilter) {
    where.push("c.primary_type = ?");
    params.push(typeFilter);
  }
  if (segmentFilter) {
    where.push("c.outreach_segment = ?");
    params.push(segmentFilter);
  }
  const sql = `SELECT c.id, c.email, c.business_name, c.website, c.primary_type, c.outreach_segment, c.created_at,
        (SELECT COUNT(*) FROM send_queue sq WHERE sq.contact_id = c.id AND sq.status = 'sent') AS sent_count,
        (SELECT COUNT(DISTINCT sq.delivery_id) FROM send_queue sq
         INNER JOIN tracking_events te ON te.delivery_id = sq.delivery_id AND te.type = 'open'
         WHERE sq.contact_id = c.id AND sq.status = 'sent') AS opened_deliveries,
        (SELECT COUNT(DISTINCT sq.delivery_id) FROM send_queue sq
         INNER JOIN tracking_events te ON te.delivery_id = sq.delivery_id AND te.type = 'click'
         WHERE sq.contact_id = c.id AND sq.status = 'sent') AS clicked_deliveries,
        (SELECT MAX(sq.sent_at) FROM send_queue sq WHERE sq.contact_id = c.id AND sq.status = 'sent') AS last_sent_at
       FROM contacts c
       WHERE ${where.join(" AND ")}
       ORDER BY c.email COLLATE NOCASE`;

  const rows = db.prepare(sql).all(...params) as ContactRow[];

  const qs = new URLSearchParams();
  if (typeFilter) qs.set("primary_type", typeFilter);
  if (segmentFilter) qs.set("outreach_segment", segmentFilter);
  const campaignFilterHref = `/campaigns/new${qs.toString() ? `?${qs.toString()}` : ""}`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Contacts</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Everyone imported from <Link href="/upload">Upload</Link>. Filter by industry fields from your CSV, then{" "}
          <Link href={campaignFilterHref} className="underline">
            start a campaign
          </Link>{" "}
          with the same filter. Stats count <strong>sent</strong> deliveries only; opens/clicks are distinct deliveries
          with at least one event.
        </p>
      </div>

      <section className="flex flex-wrap items-end gap-4 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <form method="get" className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Primary type</span>
            <select
              name="primary_type"
              defaultValue={typeFilter}
              className="min-w-[12rem] rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All</option>
              {distinctTypes.map(({ v }) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Outreach segment</span>
            <select
              name="outreach_segment"
              defaultValue={segmentFilter}
              className="min-w-[12rem] rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All</option>
              {distinctSegments.map(({ v }) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            Apply
          </button>
          {(typeFilter || segmentFilter) && (
            <Link
              href="/contacts"
              className="text-sm text-zinc-600 underline dark:text-zinc-400"
            >
              Clear filters
            </Link>
          )}
        </form>
      </section>

      <section className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Business</th>
              <th className="px-3 py-2 font-medium">Primary type</th>
              <th className="px-3 py-2 font-medium">Outreach</th>
              <th className="px-3 py-2 font-medium">Times emailed</th>
              <th className="px-3 py-2 font-medium">Opened</th>
              <th className="px-3 py-2 font-medium">Clicked</th>
              <th className="px-3 py-2 font-medium">Last sent</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-zinc-500">
                  No contacts match.{" "}
                  <Link href="/upload" className="underline">
                    Upload a CSV
                  </Link>
                  {(typeFilter || segmentFilter) ? (
                    <>
                      {" "}
                      or <Link href="/contacts" className="underline">clear filters</Link>.
                    </>
                  ) : null}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-b border-zinc-100 dark:border-zinc-800">
                  <td className="px-3 py-2 font-mono text-xs">{r.email}</td>
                  <td className="max-w-[140px] truncate px-3 py-2">{r.business_name || "—"}</td>
                  <td className="max-w-[120px] truncate px-3 py-2 text-xs">{r.primary_type || "—"}</td>
                  <td className="max-w-[120px] truncate px-3 py-2 text-xs">{r.outreach_segment || "—"}</td>
                  <td className="px-3 py-2 font-mono">{r.sent_count}</td>
                  <td className="px-3 py-2">
                    {r.sent_count === 0 ? (
                      "—"
                    ) : r.opened_deliveries > 0 ? (
                      <span className="text-emerald-700 dark:text-emerald-400">Yes ({r.opened_deliveries})</span>
                    ) : (
                      <span className="text-zinc-500">No</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {r.sent_count === 0 ? (
                      "—"
                    ) : r.clicked_deliveries > 0 ? (
                      <span className="text-emerald-700 dark:text-emerald-400">Yes ({r.clicked_deliveries})</span>
                    ) : (
                      <span className="text-zinc-500">No</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400">
                    {formatMailTime(r.last_sent_at)}
                  </td>
                  <td className="space-x-2 px-3 py-2 text-right whitespace-nowrap">
                    <Link href={`/contacts/${r.id}`} className="text-zinc-700 underline dark:text-zinc-300">
                      Details
                    </Link>
                    <form action={deleteContact} className="inline">
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" className="text-red-600 hover:underline dark:text-red-400">
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border border-zinc-200 border-dashed p-4 dark:border-zinc-700">
        <h2 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Start fresh</h2>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Remove every contact (and their queued sends) to re-import with a new file.
        </p>
        <div className="mt-3">
          <ClearAllContactsButton />
        </div>
      </section>
    </div>
  );
}
