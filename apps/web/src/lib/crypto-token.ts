import crypto from "crypto";

function encryptionKey(): Buffer {
  const k =
    process.env.ENCRYPTION_KEY?.trim() ||
    process.env.OAUTH_ENCRYPTION_KEY?.trim();
  if (!k) {
    throw new Error(
      "ENCRYPTION_KEY is not set (use 64 hex chars or a passphrase). Legacy OAUTH_ENCRYPTION_KEY is accepted as a passphrase.",
    );
  }
  if (/^[0-9a-fA-F]{64}$/.test(k)) {
    return Buffer.from(k, "hex");
  }
  return crypto.scryptSync(k, "mailometer-oauth", 32);
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const key = encryptionKey();
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64url");
}

export function decryptSecret(blob: string): string {
  const buf = Buffer.from(blob, "base64url");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const key = encryptionKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
