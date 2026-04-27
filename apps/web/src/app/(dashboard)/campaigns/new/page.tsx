import Link from "next/link";

import { getEmailSignature } from "@/lib/composer-signature";
import { getDb } from "@/lib/db";

import { CampaignForm } from "./campaign-form";

type Search = { primary_type?: string; outreach_segment?: string };

export default async function NewCampaignPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const typeFilter = (sp.primary_type ?? "").trim();
  const segmentFilter = (sp.outreach_segment ?? "").trim();

  const signature = getEmailSignature();
  const where: string[] = ["1=1"];
  const params: string[] = [];
  if (typeFilter) {
    where.push("primary_type = ?");
    params.push(typeFilter);
  }
  if (segmentFilter) {
    where.push("outreach_segment = ?");
    params.push(segmentFilter);
  }
  const sql = `SELECT id, email, business_name, primary_type, outreach_segment FROM contacts WHERE ${where.join(
    " AND ",
  )} ORDER BY email COLLATE NOCASE`;
  const contacts = getDb().prepare(sql).all(...params) as {
    id: string;
    email: string;
    business_name: string;
    primary_type: string;
    outreach_segment: string;
  }[];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/campaigns" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          ← Campaigns
        </Link>
        <h1 className="mt-2 text-xl font-semibold">New campaign</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Preview the message, pick recipients, and schedule. You will land on the campaign page when saved.
        </p>
        {(typeFilter || segmentFilter) && (
          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
            Showing contacts matching filters from the URL
            {typeFilter ? (
              <>
                : primary type <span className="font-mono">{typeFilter}</span>
              </>
            ) : null}
            {segmentFilter ? (
              <>
                {typeFilter ? "; " : ": "}
                outreach <span className="font-mono">{segmentFilter}</span>
              </>
            ) : null}
            .{" "}
            <Link href="/campaigns/new" className="underline">
              Clear filters
            </Link>
            {" · "}
            <Link href="/contacts" className="underline">
              Edit filters on Contacts
            </Link>
          </p>
        )}
      </div>
      <CampaignForm contacts={contacts} defaultSignature={signature} />
    </div>
  );
}
