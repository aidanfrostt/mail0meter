"use client";

import Papa from "papaparse";
import { useMemo, useState, useTransition } from "react";

import { ClearAllContactsButton } from "@/app/(dashboard)/contacts/clear-all-contacts-button";
import { mapCsvRow, parsePastedContactText } from "@/lib/csv-map";

import { importContacts, type ImportRow } from "./actions";

type PreviewRow = {
  raw: Record<string, string>;
  mapped: ImportRow | null;
};

export function UploadClient() {
  const [filePreview, setFilePreview] = useState<PreviewRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [pasteText, setPasteText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const pastePreview = useMemo(() => parsePastedContactText(pasteText), [pasteText]);
  const usingPaste = pasteText.trim().length > 0;
  const preview = usingPaste ? pastePreview : filePreview;

  const validRows = useMemo(() => preview.map((p) => p.mapped).filter(Boolean) as ImportRow[], [preview]);

  function onFile(f: File | null) {
    setErr(null);
    setOk(null);
    if (!f) {
      setFilePreview([]);
      setFileName("");
      return;
    }
    setFileName(f.name);
    void f.text().then((text) => {
      const parsed = Papa.parse<Record<string, string>>(text, {
        header: true,
        skipEmptyLines: true,
      });
      if (parsed.errors.length) {
        setErr(parsed.errors[0]?.message ?? "CSV parse error");
        setFilePreview([]);
        return;
      }
      const rows: PreviewRow[] = (parsed.data ?? []).map((raw) => ({
        raw,
        mapped: mapCsvRow(raw),
      }));
      setFilePreview(rows);
    });
  }

  function doImport() {
    setErr(null);
    setOk(null);
    startTransition(async () => {
      try {
        const res = await importContacts(validRows);
        setOk(`Imported / updated ${res.imported} contact(s).`);
        setFilePreview([]);
        setFileName("");
        setPasteText("");
      } catch (e) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    });
  }

  return (
    <div className="space-y-6">
      <label className="flex flex-col gap-2 text-sm">
        <span className="font-medium">CSV file</span>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          className="text-sm"
        />
      </label>
      <label className="flex flex-col gap-2 text-sm">
        <span className="font-medium">Or paste raw data</span>
        <textarea
          value={pasteText}
          onChange={(e) => {
            setPasteText(e.target.value);
            setErr(null);
            setOk(null);
          }}
          rows={8}
          placeholder={
            "One contact per line. Examples:\n" +
            "jane@example.com\n" +
            "jane@example.com\tAcme Inc\thttps://acme.example\n" +
            "jane@example.com, Acme Inc\n\n" +
            "Or paste a full CSV (header: Business Name, Website, Primary Type, Types, …)."
          }
          className="rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono text-xs leading-relaxed dark:border-zinc-700 dark:bg-zinc-950"
        />
        <span className="text-xs text-zinc-500">
          When this box has text, the preview uses the paste instead of the file. Tab or comma between columns;
          extra commas inside quoted fields are OK.
        </span>
      </label>
      {usingPaste ? (
        <p className="text-xs text-zinc-500">
          Pasted preview — {preview.length} row(s),{" "}
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">{validRows.length}</span> with a
          valid email.
        </p>
      ) : fileName ? (
        <p className="text-xs text-zinc-500">
          Loaded <span className="font-mono">{fileName}</span> — {preview.length} data row(s),{" "}
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">{validRows.length}</span> with a
          valid email.
        </p>
      ) : null}

      {preview.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
              <tr>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2">Email</th>
                <th className="px-2 py-2">Business</th>
                <th className="px-2 py-2">Website</th>
                <th className="px-2 py-2">Primary type</th>
                <th className="px-2 py-2">Outreach</th>
                <th className="px-2 py-2">Reachable</th>
              </tr>
            </thead>
            <tbody>
              {preview.map((p, i) => (
                <tr
                  key={i}
                  className={
                    p.mapped
                      ? "border-b border-zinc-100 bg-emerald-50/40 dark:border-zinc-800 dark:bg-emerald-950/20"
                      : "border-b border-zinc-100 bg-amber-50/50 dark:border-zinc-800 dark:bg-amber-950/20"
                  }
                >
                  <td className="px-2 py-1.5">{p.mapped ? "import" : "skip"}</td>
                  <td className="px-2 py-1.5 font-mono">{p.mapped?.email ?? "—"}</td>
                  <td className="max-w-[200px] truncate px-2 py-1.5">
                    {p.mapped?.business_name ?? Object.values(p.raw).slice(0, 2).join(" · ")}
                  </td>
                  <td className="max-w-[160px] truncate px-2 py-1.5">{p.mapped?.website ?? "—"}</td>
                  <td className="max-w-[120px] truncate px-2 py-1.5">{p.mapped?.primary_type ?? "—"}</td>
                  <td className="max-w-[120px] truncate px-2 py-1.5">{p.mapped?.outreach_segment ?? "—"}</td>
                  <td className="max-w-[80px] truncate px-2 py-1.5">{p.mapped?.reachable ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={validRows.length === 0 || pending}
          onClick={() => doImport()}
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {pending ? "Importing…" : `Import ${validRows.length} contact(s)`}
        </button>
      </div>

      {err ? <p className="text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      {ok ? <p className="text-sm text-emerald-700 dark:text-emerald-400">{ok}</p> : null}

      <section className="rounded-lg border border-zinc-200 border-dashed p-4 dark:border-zinc-700">
        <h2 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Start fresh</h2>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Remove every imported contact before loading a new CSV format.
        </p>
        <div className="mt-3">
          <ClearAllContactsButton />
        </div>
      </section>
    </div>
  );
}
