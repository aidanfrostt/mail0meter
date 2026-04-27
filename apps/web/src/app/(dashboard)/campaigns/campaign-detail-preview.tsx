"use client";

import { useMemo, useState } from "react";

import type { SavedSignature } from "@/lib/composer-signature";
import { buildPreviewHtml, mergeTemplate } from "@/lib/email-body";

export type PreviewContact = { id: string; email: string; business_name: string };

export function CampaignDetailPreview({
  subjectTemplate,
  bodyText,
  bodyHtml,
  contacts,
  defaultSignature = { plain: "", html: "" },
}: {
  subjectTemplate: string;
  bodyText: string;
  bodyHtml: string | null;
  contacts: PreviewContact[];
  defaultSignature?: SavedSignature;
}) {
  const [previewContactId, setPreviewContactId] = useState(contacts[0]?.id ?? "");

  const vars = useMemo(() => {
    const c = contacts.find((x) => x.id === previewContactId) ?? contacts[0];
    if (!c) return { business_name: "Business name", email: "you@example.com" };
    return { business_name: c.business_name || "Business name", email: c.email };
  }, [contacts, previewContactId]);

  const previewSubject = useMemo(() => mergeTemplate(subjectTemplate, vars), [subjectTemplate, vars]);
  const previewHtml = useMemo(
    () => buildPreviewHtml(bodyText, bodyHtml, vars, defaultSignature),
    [bodyText, bodyHtml, vars, defaultSignature],
  );

  if (contacts.length === 0) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        No recipients yet — preview uses sample merge values.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-600 dark:text-zinc-400">Preview as:</span>
        <select
          value={previewContactId}
          onChange={(e) => setPreviewContactId(e.target.value)}
          className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
        >
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.email}
            </option>
          ))}
        </select>
      </label>
      <div className="rounded-lg border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div className="border-b border-zinc-200 px-3 py-2 text-sm font-medium dark:border-zinc-800">
          {previewSubject}
        </div>
        <iframe title="Campaign preview" sandbox="" className="h-[min(480px,65vh)] w-full bg-white" srcDoc={previewHtml} />
      </div>
    </div>
  );
}
