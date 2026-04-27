/**
 * GET `/api/auth/google/callback` — validates `state`, exchanges `code`, encrypts and
 * stores the refresh token plus connected Gmail address.
 */
import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";

import { getOAuth2Client, persistGmailTokens } from "@/lib/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function oauthRedirectUriFromRequest(req: NextRequest): string {
  return `${req.nextUrl.origin}/api/auth/google/callback`;
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.cookies.get("gmail_oauth_state")?.value;
  const base = url.origin;
  const redirectUri = oauthRedirectUriFromRequest(req);

  const googleErr = url.searchParams.get("error");
  const googleErrDesc = url.searchParams.get("error_description");
  if (googleErr) {
    const detail = [googleErr, googleErrDesc].filter(Boolean).join(": ").slice(0, 400);
    return NextResponse.redirect(
      new URL(`/settings?error=google_denied&detail=${encodeURIComponent(detail)}`, base),
    );
  }

  if (!code || !state || !cookieState || state !== cookieState) {
    const hint =
      !cookieState
        ? "Missing state cookie (use the same host you started from, e.g. only localhost or only 127.0.0.1)."
        : "State mismatch.";
    return NextResponse.redirect(
      new URL(`/settings?error=oauth_state&detail=${encodeURIComponent(hint)}`, base),
    );
  }

  try {
    const oauth2 = getOAuth2Client(redirectUri);
    const { tokens } = await oauth2.getToken(code);
    if (!tokens.refresh_token) {
      return NextResponse.redirect(
        new URL(
          `/settings?error=no_refresh&detail=${encodeURIComponent(
            "Google did not return a refresh token. Remove Mailometer access at https://myaccount.google.com/permissions and try Connect again.",
          )}`,
          base,
        ),
      );
    }
    oauth2.setCredentials(tokens);
    const oauth2Api = google.oauth2({ version: "v2", auth: oauth2 });
    const userinfo = await oauth2Api.userinfo.get();
    const email = userinfo.data.email ?? "unknown";
    persistGmailTokens(email, tokens.refresh_token);
    const res = NextResponse.redirect(new URL("/settings?gmail=connected", base));
    res.cookies.delete("gmail_oauth_state");
    return res;
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).slice(0, 400);
    return NextResponse.redirect(
      new URL(`/settings?error=oauth_exchange&detail=${encodeURIComponent(msg)}`, base),
    );
  }
}
