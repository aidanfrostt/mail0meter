"use client";

import { useMemo, useState, useTransition } from "react";

function isNextRedirect(err: unknown): boolean {
  if (typeof err !== "object" || err === null || !("digest" in err)) return false;
  const d = (err as { digest?: unknown }).digest;
  return typeof d === "string" && d.startsWith("NEXT_REDIRECT");
}

import { buildPreviewHtml, mergeTemplate } from "@/lib/email-body";

import type { SavedSignature } from "@/lib/composer-signature";

import { createCampaignAndEnqueue, type CreateCampaignInput } from "../actions";

export type ContactOption = {
  id: string;
  email: string;
  business_name: string;
  primary_type?: string;
  outreach_segment?: string;
};

const EMPTY_SIG: SavedSignature = { plain: "", html: "" };

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function dateToDateValue(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function dateToTimeValue(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function applySchedule(setDate: (s: string) => void, setTime: (s: string) => void, d: Date) {
  setDate(dateToDateValue(d));
  setTime(dateToTimeValue(d));
}

export function CampaignForm({
  contacts,
  defaultSignature = EMPTY_SIG,
}: {
  contacts: ContactOption[];
  /** Saved signature from Settings; appended when sending (preview matches). */
  defaultSignature?: SavedSignature;
}) {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [contactMode, setContactMode] = useState<"all" | "selected">("selected");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [sendDate, setSendDate] = useState(() => dateToDateValue(new Date()));
  const [sendTime, setSendTime] = useState(() => dateToTimeValue(new Date()));
  const [err, setErr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const filteredContacts = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.email.toLowerCase().includes(q) ||
        (c.business_name && c.business_name.toLowerCase().includes(q)) ||
        (c.primary_type && c.primary_type.toLowerCase().includes(q)) ||
        (c.outreach_segment && c.outreach_segment.toLowerCase().includes(q)),
    );
  }, [contacts, filter]);

  const previewVars = useMemo(() => {
    if (contactMode === "all" && contacts.length > 0) {
      const c = contacts[0]!;
      return { business_name: c.business_name || "Business name", email: c.email };
    }
    const firstSel = contacts.find((c) => selectedIds.has(c.id));
    if (firstSel) {
      return { business_name: firstSel.business_name || "Business name", email: firstSel.email };
    }
    return { business_name: "Acme Corp", email: "jane@example.com" };
  }, [contactMode, contacts, selectedIds]);

  const previewSubject = useMemo(() => mergeTemplate(subject, previewVars), [subject, previewVars]);
  const previewHtml = useMemo(
    () => buildPreviewHtml(bodyText, bodyHtml || null, previewVars, defaultSignature),
    [bodyText, bodyHtml, previewVars, defaultSignature],
  );

  function toggleContact(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllFiltered() {
    setSelectedIds(new Set(filteredContacts.map((c) => c.id)));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  function submit() {
    setErr(null);
    let contactIds: string[];
    if (contactMode === "all") {
      contactIds = contacts.map((c) => c.id);
    } else {
      contactIds = Array.from(selectedIds);
    }
    if (contactIds.length === 0) {
      setErr("Select at least one contact.");
      return;
    }
    const combined = `${sendDate}T${sendTime.length === 5 ? `${sendTime}:00` : sendTime}`;
    const when = new Date(combined);
    if (Number.isNaN(when.getTime())) {
      setErr("Choose a valid send date and time.");
      return;
    }
    const scheduledIso = when.toISOString();
    const payload: CreateCampaignInput = {
      name,
      subject,
      body_text: bodyText,
      body_html: bodyHtml.trim() || null,
      contactIds,
      scheduledAt: scheduledIso,
    };
    startTransition(async () => {
      try {
        await createCampaignAndEnqueue(payload);
      } catch (e) {
        if (isNextRedirect(e)) return;
        setErr(e instanceof Error ? e.message : String(e));
      }
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Campaign name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Subject</span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
            className="rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Body (plain text)</span>
          <textarea
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            required
            rows={8}
            className="rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
          <span className="text-xs text-zinc-500">
            If you leave HTML empty, <code className="rounded bg-zinc-200 px-0.5 dark:bg-zinc-800">https://…</code> links
            and common domains (e.g. <code className="rounded bg-zinc-200 px-0.5 dark:bg-zinc-800">AidanFrost.ca</code>)
            are turned into clickable links in the sent email.
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Body (HTML, optional)</span>
          <textarea
            value={bodyHtml}
            onChange={(e) => setBodyHtml(e.target.value)}
            rows={6}
            className="rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>

        <fieldset className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
          <legend className="px-1 text-sm font-medium">Recipients</legend>
          <div className="mt-2 flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="cm"
                checked={contactMode === "all"}
                onChange={() => setContactMode("all")}
              />
              <span>All contacts ({contacts.length})</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="cm"
                checked={contactMode === "selected"}
                onChange={() => setContactMode("selected")}
              />
              <span>Selected only</span>
            </label>
            {contactMode === "selected" ? (
              <>
                <input
                  type="search"
                  placeholder="Filter by email, business, type, or segment…"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="mt-1 rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                />
                <div className="flex gap-2 text-xs">
                  <button type="button" onClick={selectAllFiltered} className="underline">
                    Select all shown
                  </button>
                  <button type="button" onClick={clearSelection} className="underline">
                    Clear
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto rounded border border-zinc-200 dark:border-zinc-800">
                  {filteredContacts.length === 0 ? (
                    <p className="p-2 text-xs text-zinc-500">No matches.</p>
                  ) : (
                    filteredContacts.map((c) => (
                      <label
                        key={c.id}
                        className="flex cursor-pointer items-center gap-2 border-b border-zinc-100 px-2 py-1.5 text-xs last:border-0 dark:border-zinc-800"
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(c.id)}
                          onChange={() => toggleContact(c.id)}
                        />
                        <span className="font-mono">{c.email}</span>
                        {c.business_name ? (
                          <span className="truncate text-zinc-500">{c.business_name}</span>
                        ) : null}
                        {c.primary_type || c.outreach_segment ? (
                          <span className="truncate text-xs text-zinc-400">
                            {[c.primary_type, c.outreach_segment].filter(Boolean).join(" · ")}
                          </span>
                        ) : null}
                      </label>
                    ))
                  )}
                </div>
              </>
            ) : null}
          </div>
        </fieldset>

        <fieldset className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
          <legend className="px-1 text-sm font-medium">Send schedule</legend>
          <p className="mt-1 text-xs text-zinc-500">
            Uses your computer&apos;s time zone. Pick a date on the calendar, then a time.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              onClick={() => applySchedule(setSendDate, setSendTime, new Date())}
            >
              Now
            </button>
            <button
              type="button"
              className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              onClick={() => {
                const d = new Date();
                d.setTime(d.getTime() + 60 * 60 * 1000);
                applySchedule(setSendDate, setSendTime, d);
              }}
            >
              +1 hour
            </button>
            <button
              type="button"
              className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              onClick={() => {
                const d = new Date();
                d.setDate(d.getDate() + 1);
                d.setHours(9, 0, 0, 0);
                applySchedule(setSendDate, setSendTime, d);
              }}
            >
              Tomorrow 9:00
            </button>
            <button
              type="button"
              className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              onClick={() => {
                const d = new Date();
                const dow = d.getDay();
                let add = (8 - dow) % 7;
                if (add === 0) add = 7;
                d.setDate(d.getDate() + add);
                d.setHours(9, 0, 0, 0);
                applySchedule(setSendDate, setSendTime, d);
              }}
            >
              Next Mon 9:00
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Date</span>
              <input
                type="date"
                value={sendDate}
                onChange={(e) => setSendDate(e.target.value)}
                className="rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Time</span>
              <input
                type="time"
                value={sendTime}
                onChange={(e) => setSendTime(e.target.value)}
                className="rounded border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </label>
          </div>
        </fieldset>

        {contacts.length === 0 ? (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            No contacts yet. Import a CSV from Upload first.
          </p>
        ) : (
          <button
            type="button"
            disabled={pending || !name.trim() || !subject.trim() || !bodyText.trim()}
            onClick={() => submit()}
            className="w-fit rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {pending ? "Saving…" : "Create campaign & enqueue"}
          </button>
        )}
        {err ? <p className="text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Live preview</h2>
        <p className="text-xs text-zinc-500">
          Merge tags filled from first selected contact, or first in list when &quot;All&quot; is on. Tracking
          pixels/links are not shown here.
        </p>
        <div className="rounded-lg border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="border-b border-zinc-200 px-3 py-2 text-sm font-medium dark:border-zinc-800">
            {previewSubject || "(subject)"}
          </div>
          <iframe
            title="Email preview"
            sandbox=""
            className="h-[min(520px,70vh)] w-full rounded-b-lg bg-white"
            srcDoc={previewHtml}
          />
        </div>
      </div>
    </div>
  );
}
