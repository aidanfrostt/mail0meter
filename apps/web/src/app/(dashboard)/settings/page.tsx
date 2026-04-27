import Link from "next/link";
import { headers } from "next/headers";

import { formatMailTime } from "@/lib/format-mail-time";
import { googleOAuthRedirectUri } from "@/lib/tracking-url";
import { getDb } from "@/lib/db";

import { saveEmailSignature } from "./actions";

import { DispatchButton } from "./dispatch-button";

const ERROR_HELP: Record<string, string> = {
  oauth_state:
    "OAuth state did not match or the session cookie was missing. Open Settings on the same URL you use for the app (localhost vs 127.0.0.1 must stay consistent).",
  no_refresh:
    "Google did not issue a refresh token. Revoke Mailometer at myaccount.google.com/permissions and connect again.",
  oauth_exchange: "Token exchange failed. Check redirect URI in Google Cloud matches the URL below.",
  google_denied: "Google returned an error (access denied or misconfiguration). See detail below.",
  oauth_config: "OAuth is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and TRACKER_BASE_URL.",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ gmail?: string; error?: string; detail?: string }>;
}) {
  const sp = await searchParams;
  const connected = sp.gmail === "connected";
  const err = sp.error;
  const detail = sp.detail ? decodeURIComponent(sp.detail) : "";

  const db = getDb();
  const row = db
    .prepare(`SELECT email, updated_at FROM gmail_tokens WHERE id = 1`)
    .get() as { email: string; updated_at: string } | undefined;

  const signatureRow = db
    .prepare(`SELECT body, body_html FROM email_signature WHERE id = 1`)
    .get() as { body: string; body_html: string } | undefined;
  const signatureBody = signatureRow?.body ?? "";
  const signatureHtml = signatureRow?.body_html ?? "";

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https");
  const browserRedirectUri = `${proto}://${host}/api/auth/google/callback`;

  let envRedirectUri: string;
  try {
    envRedirectUri = googleOAuthRedirectUri();
  } catch {
    envRedirectUri = "(set TRACKER_BASE_URL or GOOGLE_REDIRECT_URI)";
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Connect Gmail for sending. In Google Cloud Console → APIs &amp; Services → Credentials → your OAuth client,
          add <strong>every</strong> redirect URI you might use (scheme + host + path must match exactly):
        </p>
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
          <li>
            <span className="font-medium">This browser session</span> (required for login to work):
            <code className="ml-1 break-all rounded bg-zinc-200 px-1 text-xs dark:bg-zinc-800">{browserRedirectUri}</code>
          </li>
          <li>
            <span className="font-medium">From env</span> (for tracking links; should match how you open the app):
            <code className="ml-1 break-all rounded bg-zinc-200 px-1 text-xs dark:bg-zinc-800">{envRedirectUri}</code>
          </li>
        </ul>
        <p className="mt-2 text-xs text-zinc-500">
          OAuth now uses the same origin as this page for the redirect, so <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">127.0.0.1</code> vs{" "}
          <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">localhost</code> no longer conflicts with{" "}
          <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">TRACKER_BASE_URL</code> for sign-in. Enable the{" "}
          <strong>Gmail API</strong> for the project and add your Google account as a test user if the app is in
          Testing mode.
        </p>
      </div>

      {connected ? (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          Gmail account saved. You can close the Google tab and return here.
        </p>
      ) : null}

      {err ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <p className="font-medium">OAuth: {err}</p>
          {ERROR_HELP[err] ? <p className="mt-1 text-xs opacity-90">{ERROR_HELP[err]}</p> : null}
          {detail ? (
            <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded bg-amber-100/80 p-2 font-mono text-xs dark:bg-amber-900/40">
              {detail}
            </pre>
          ) : null}
        </div>
      ) : null}

      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Gmail</h2>
        {row ? (
          <p className="mt-2 text-sm">
            Connected as <span className="font-semibold">{row.email}</span>
            <span className="ml-2 text-xs text-zinc-500">updated {formatMailTime(row.updated_at)}</span>
          </p>
        ) : (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">No Gmail account connected yet.</p>
        )}
        <Link
          href="/api/auth/google"
          className="mt-4 inline-flex rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Connect Gmail
        </Link>
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Email signature</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Appended after every campaign body. Merge tags:{" "}
          <code className="rounded bg-zinc-200 px-1 text-xs dark:bg-zinc-800">{"{{business_name}}"}</code>,{" "}
          <code className="rounded bg-zinc-200 px-1 text-xs dark:bg-zinc-800">{"{{email}}"}</code> (recipient). Use{" "}
          <strong>HTML signature</strong> for <code className="rounded bg-zinc-200 px-1 text-xs dark:bg-zinc-800">
            &lt;strong&gt;
          </code>
          , <code className="rounded bg-zinc-200 px-1 text-xs dark:bg-zinc-800">&lt;a href=&quot;…&quot;&gt;</code>, line
          breaks <code className="rounded bg-zinc-200 px-1 text-xs dark:bg-zinc-800">&lt;br /&gt;</code>. If HTML is
          filled, it is used for the rich part; <strong>plain</strong> is still used for the text-only MIME part when
          set, otherwise a plain-text version is approximated from the HTML.
        </p>
        <form action={saveEmailSignature} className="mt-3 space-y-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">HTML signature (optional)</span>
            <textarea
              name="signature_html"
              rows={8}
              defaultValue={signatureHtml}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
              placeholder={`<strong>Best,</strong><br /><br />\nAidan Frost<br />\n<a href="https://AidanFrost.ca">AidanFrost.ca</a>`}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Plain signature (optional)</span>
            <textarea
              name="signature"
              rows={8}
              defaultValue={signatureBody}
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
              placeholder={"Best,\n\nAidan Frost\n…"}
            />
          </label>
          <button
            type="submit"
            className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            Save signature
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Queue dispatch</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Sends up to 25 <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">pending</code> rows right away
          (ignores schedule) via <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">POST /api/send?force=1</code>.
          For cron-style runs that only pick rows whose <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">scheduled_at</code>{" "}
          is due, call <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">POST /api/send</code> without{" "}
          <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">force</code>.
        </p>
        <div className="mt-3">
          <DispatchButton />
        </div>
      </section>
    </div>
  );
}
