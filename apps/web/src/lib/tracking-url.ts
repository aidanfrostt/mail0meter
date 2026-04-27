export function getTrackerBaseUrl(): string {
  const u = process.env.TRACKER_BASE_URL?.trim();
  if (!u) {
    throw new Error("TRACKER_BASE_URL is not set (e.g. http://localhost:3000).");
  }
  return u.replace(/\/+$/, "");
}

export function googleOAuthRedirectUri(): string {
  const explicit = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (explicit && explicit.includes("/api/auth/google/callback")) {
    return explicit;
  }
  return `${getTrackerBaseUrl()}/api/auth/google/callback`;
}
