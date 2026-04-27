import crypto from "crypto";

function signingSecret(): string {
  const s = process.env.CLICK_SIGNING_SECRET;
  if (!s || !s.trim()) {
    throw new Error("CLICK_SIGNING_SECRET is not set.");
  }
  return s;
}

export function signClickUrl(deliveryId: string, targetUrl: string): string {
  const payload = JSON.stringify({ d: deliveryId, u: targetUrl });
  const sig = crypto.createHmac("sha256", signingSecret()).update(payload).digest("base64url");
  const b = Buffer.from(payload, "utf8").toString("base64url");
  return `${b}.${sig}`;
}

export function verifyClickToken(token: string): { deliveryId: string; url: string } | null {
  try {
    const lastDot = token.lastIndexOf(".");
    if (lastDot <= 0) return null;
    const payloadB64 = token.slice(0, lastDot);
    const sig = token.slice(lastDot + 1);
    const payload = Buffer.from(payloadB64, "base64url").toString("utf8");
    const expect = crypto.createHmac("sha256", signingSecret()).update(payload).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expect);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(payload) as { d?: unknown; u?: unknown };
    if (typeof parsed.d === "string" && typeof parsed.u === "string") {
      return { deliveryId: parsed.d, url: parsed.u };
    }
    return null;
  } catch {
    return null;
  }
}
