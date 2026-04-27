"use client";

import { useState } from "react";

export function DispatchButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/send?force=1", { method: "POST" });
      const body = (await res.json()) as { ok?: boolean; due?: number; sent?: number; error?: string };
      if (!res.ok) {
        setMsg(body.error ?? `HTTP ${res.status}`);
        return;
      }
      setMsg(`Pending batch: ${body.due ?? 0}, sent: ${body.sent ?? 0}.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {busy ? "Processing…" : "Process queue now"}
      </button>
      {msg ? <p className="text-sm text-zinc-600 dark:text-zinc-400">{msg}</p> : null}
    </div>
  );
}
