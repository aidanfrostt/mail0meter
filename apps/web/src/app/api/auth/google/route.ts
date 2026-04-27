/**
 * GET `/api/auth/google` — starts Google OAuth (offline refresh token); stores CSRF
 * `state` in an httpOnly cookie for the callback route.
 */
import crypto from "crypto";

import { NextRequest, NextResponse } from "next/server";

import { getOAuth2Client } from "@/lib/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function oauthRedirectUriFromRequest(req: NextRequest): string {
  const u = req.nextUrl;
  return `${u.origin}/api/auth/google/callback`;
}

export async function GET(req: NextRequest) {
  const state = crypto.randomBytes(32).toString("hex");
  const redirectUri = oauthRedirectUriFromRequest(req);
  let oauth2;
  try {
    oauth2 = getOAuth2Client(redirectUri);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const base = req.nextUrl.origin;
    return NextResponse.redirect(new URL(`/settings?error=oauth_config&detail=${encodeURIComponent(msg)}`, base));
  }
  const url = oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/userinfo.email",
      "openid",
    ],
    state,
  });
  const res = NextResponse.redirect(url);
  res.cookies.set("gmail_oauth_state", state, { httpOnly: true, maxAge: 600, path: "/" });
  return res;
}
