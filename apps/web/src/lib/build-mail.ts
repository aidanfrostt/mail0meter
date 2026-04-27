/**
 * Outgoing mail assembly: template merge, optional HTML + signature, autolink plain text,
 * wrap `https` links for click tracking, inject open pixel, RFC 822 + Gmail raw base64url.
 */
import { signClickUrl } from "@/lib/click-token";
import { buildSignatureAppendFragment } from "@/lib/email-signature-render";
import { mergeTemplate } from "@/lib/email-body";
import { approxPlainFromHtml } from "@/lib/html-to-plain-snippet";
import type { SavedSignature } from "@/lib/composer-signature";
import { linkifyPlainTextToHtmlContent } from "@/lib/linkify-plain-html";
import { getTrackerBaseUrl } from "@/lib/tracking-url";

export { mergeTemplate } from "@/lib/email-body";

function wrapHtmlLinks(html: string, deliveryId: string, base: string): string {
  return html.replace(/href=(["'])(https?:\/\/[^"']+)\1/gi, (_m, quote: string, url: string) => {
    const token = signClickUrl(deliveryId, url);
    const enc = encodeURIComponent(token);
    return `href=${quote}${base}/api/t/c/${enc}${quote}`;
  });
}

function injectOpenPixel(html: string, deliveryId: string, base: string): string {
  const pixel = `<img src="${base}/api/t/o/${deliveryId}" width="1" height="1" style="display:none" alt="" />`;
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${pixel}</body>`);
  }
  return `${html}\n${pixel}`;
}

function chunkBase64(b64: string): string {
  return b64.replace(/.{1,76}/g, (m) => `${m}\r\n`).trimEnd();
}

function appendBeforeBodyClose(html: string, fragment: string): string {
  if (!fragment) return html;
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${fragment}</body>`);
  return `${html}\n${fragment}`;
}

export function prepareBodies(
  bodyText: string,
  bodyHtml: string | null | undefined,
  deliveryId: string,
  vars: { business_name: string; email: string },
  signature?: SavedSignature | null,
): { text: string; html: string } {
  const base = getTrackerBaseUrl();
  const textMerged = mergeTemplate(bodyText, vars);
  const sig = signature ?? { plain: "", html: "" };
  const sigHtmlMerged = sig.html.trim() ? mergeTemplate(sig.html.trim(), vars) : "";
  const sigPlainMerged = sig.plain.trim() ? mergeTemplate(sig.plain.trim(), vars) : "";
  const forTextAppend =
    sigPlainMerged || (sigHtmlMerged ? approxPlainFromHtml(sigHtmlMerged) : "");
  const textWithSig = forTextAppend ? `${textMerged}\n\n${forTextAppend}` : textMerged;
  const sigFragment = buildSignatureAppendFragment(sigHtmlMerged, sigPlainMerged);

  let htmlMerged: string;
  if (bodyHtml && bodyHtml.trim()) {
    htmlMerged = mergeTemplate(bodyHtml.trim(), vars);
    htmlMerged = appendBeforeBodyClose(htmlMerged, sigFragment);
  } else {
    const linkedBody = linkifyPlainTextToHtmlContent(textMerged);
    const paras = `<p>${linkedBody.replace(/\n/g, "</p><p>")}</p>`;
    htmlMerged = `<!DOCTYPE html><html><body>${paras}${sigFragment}</body></html>`;
  }
  htmlMerged = wrapHtmlLinks(htmlMerged, deliveryId, base);
  htmlMerged = injectOpenPixel(htmlMerged, deliveryId, base);
  const trackingLine = `\n\n--\nOpen tracking: ${base}/api/t/o/${deliveryId}`;
  return { text: textWithSig + trackingLine, html: htmlMerged };
}

export function buildRfc822(params: {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): string {
  const boundary = `mailometer_${cryptoRandomId()}`;
  const textB64 = chunkBase64(Buffer.from(params.text, "utf8").toString("base64"));
  const htmlB64 = chunkBase64(Buffer.from(params.html, "utf8").toString("base64"));
  const subject = params.subject.replace(/\r?\n/g, " ");
  return [
    `From: ${params.from}`,
    `To: ${params.to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    textB64,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    htmlB64,
    "",
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

function cryptoRandomId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function toGmailRaw(rfc822: string): string {
  return Buffer.from(rfc822, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
