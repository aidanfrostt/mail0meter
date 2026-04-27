"use client";

import { useState } from "react";

export function SendNowButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/send?force=1", { method: "POST" });
      const body = (await res.json()) as {
        ok?: boolean;
        due?: number;
        sent?: number;
        errors?: string[];
      };
      if (!res.ok) {
        setMsg(typeof body === "object" && body && "error" in body ? String((body as { error: string }).error) : `HTTP ${res.status}`);
        return;
      }
      setMsg(`Pulled ${body.due ?? 0} pending row(s); sent ${body.sent ?? 0}.`);
      window.location.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
      >
        {busy ? "Sending…" : "Send now"}
      </button>
      {msg ? <p className="max-w-xs text-right text-xs text-zinc-600 dark:text-zinc-400">{msg}</p> : null}
    </div>
  );
}
