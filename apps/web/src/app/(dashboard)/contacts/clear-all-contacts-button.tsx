"use client";

import { useState, useTransition } from "react";

import { clearAllContacts } from "./actions";
import { CLEAR_ALL_CONTACTS_TOKEN } from "./clear-all-contacts-token";

export function ClearAllContactsButton() {
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setErr(null);
          setOk(null);
          if (
            !window.confirm(
              "Delete every contact? Their queued sends are removed (database cascade). Orphan tracking rows are cleaned up. Campaigns remain. This cannot be undone.",
            )
          ) {
            return;
          }
          startTransition(async () => {
            try {
              await clearAllContacts(CLEAR_ALL_CONTACTS_TOKEN);
              setOk("All contacts removed.");
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e));
            }
          });
        }}
        className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm text-red-800 disabled:opacity-50 dark:border-red-900 dark:bg-zinc-950 dark:text-red-300"
      >
        {pending ? "Clearing…" : "Clear all contacts…"}
      </button>
      {err ? <p className="text-sm text-red-600 dark:text-red-400">{err}</p> : null}
      {ok ? <p className="text-sm text-emerald-700 dark:text-emerald-400">{ok}</p> : null}
    </div>
  );
}
