import "@/lib/load-root-env";

import { google } from "googleapis";

import { decryptSecret, encryptSecret } from "@/lib/crypto-token";
import { getDb } from "@/lib/db";
import { googleOAuthRedirectUri } from "@/lib/tracking-url";

/**
 * @param redirectUriOverride — Use the current request origin + `/api/auth/google/callback` in API routes
 *   so it matches the browser (localhost vs 127.0.0.1). Falls back to env-based URI when omitted (e.g. tests).
 */
export function getOAuth2Client(redirectUriOverride?: string) {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!id || !secret) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set.");
  }
  const legacyRedirect = process.env.GOOGLE_REDIRECT_URI?.trim();
  const envRedirect =
    legacyRedirect && legacyRedirect.includes("/api/auth/google/callback")
      ? legacyRedirect
      : undefined;
  const redirect = redirectUriOverride?.trim() || envRedirect || googleOAuthRedirectUri();
  return new google.auth.OAuth2(id, secret, redirect);
}

export function getStoredRefreshToken(): { email: string; refreshToken: string } | null {
  const row = getDb()
    .prepare("SELECT email, refresh_token_enc FROM gmail_tokens WHERE id = 1")
    .get() as { email: string; refresh_token_enc: string } | undefined;
  if (!row) return null;
  return { email: row.email, refreshToken: decryptSecret(row.refresh_token_enc) };
}

export async function getGmailClient() {
  const stored = getStoredRefreshToken();
  if (!stored) {
    throw new Error("Gmail is not connected. Open Settings and connect your account.");
  }
  const oauth2 = getOAuth2Client();
  oauth2.setCredentials({ refresh_token: stored.refreshToken });
  const gmail = google.gmail({ version: "v1", auth: oauth2 });
  return { gmail, fromEmail: stored.email, oauth2 };
}

export function persistGmailTokens(email: string, refreshToken: string): void {
  const enc = encryptSecret(refreshToken);
  getDb()
    .prepare(
      `INSERT INTO gmail_tokens (id, email, refresh_token_enc, updated_at)
       VALUES (1, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         email = excluded.email,
         refresh_token_enc = excluded.refresh_token_enc,
         updated_at = datetime('now')`,
    )
    .run(email, enc);
}
