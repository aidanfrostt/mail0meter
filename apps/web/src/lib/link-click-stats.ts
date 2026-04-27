/**
 * Aggregates per-URL click counts from `tracking_events` for campaign analytics
 * (body + signature links that were wrapped at send time).
 */
import Database from "better-sqlite3";

export type LinkClickStatRow = {
  url: string;
  /** One delivery_id = one recipient for that send */
  uniqueRecipients: number;
  totalClicks: number;
  /** Contact emails when join to send_queue/contacts succeeds */
  recipientEmails: string[];
};

/**
 * Per-URL click stats for a campaign. Each click stores `target_url` (original destination);
 * signature and body links are included as long as they were sent as http(s) anchor hrefs.
 */
export function getLinkClickStatsForCampaign(db: Database.Database, campaignId: string): LinkClickStatRow[] {
  const raw = db
    .prepare(
      `SELECT te.target_url AS url, te.delivery_id, c.email AS contact_email
       FROM tracking_events te
       LEFT JOIN send_queue sq ON sq.delivery_id = te.delivery_id
       LEFT JOIN contacts c ON c.id = sq.contact_id
       WHERE te.type = 'click'
         AND te.target_url IS NOT NULL
         AND TRIM(te.target_url) != ''
         AND (te.campaign_id = ? OR sq.campaign_id = ?)`,
    )
    .all(campaignId, campaignId) as { url: string; delivery_id: string; contact_email: string | null }[];

  const byUrl = new Map<string, { deliveries: Set<string>; clicks: number; emails: Set<string> }>();
  for (const row of raw) {
    const url = row.url;
    let bucket = byUrl.get(url);
    if (!bucket) {
      bucket = { deliveries: new Set(), clicks: 0, emails: new Set() };
      byUrl.set(url, bucket);
    }
    bucket.clicks += 1;
    bucket.deliveries.add(row.delivery_id);
    const em = row.contact_email?.trim();
    if (em) bucket.emails.add(em);
  }

  return [...byUrl.entries()]
    .map(([url, v]) => ({
      url,
      uniqueRecipients: v.deliveries.size,
      totalClicks: v.clicks,
      recipientEmails: [...v.emails].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })),
    }))
    .sort((a, b) => b.totalClicks - a.totalClicks);
}
