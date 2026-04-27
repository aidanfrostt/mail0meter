import type { SavedSignature } from "@/lib/composer-signature";
import { buildSignatureAppendFragment } from "@/lib/email-signature-render";
import { linkifyPlainTextToHtmlContent } from "@/lib/linkify-plain-html";

/** Merge tags + HTML body helpers (safe for client — no tracking secrets). */

export function mergeTemplate(
  tpl: string,
  vars: { business_name: string; email: string },
): string {
  return tpl.replaceAll("{{business_name}}", vars.business_name).replaceAll("{{email}}", vars.email);
}

function appendBeforeBodyClose(html: string, fragment: string): string {
  if (!fragment) return html;
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${fragment}</body>`);
  return `${html}\n${fragment}`;
}

/** HTML shown in UI preview (no tracking pixel / link wrapping). */
export function buildPreviewHtml(
  bodyText: string,
  bodyHtml: string | null | undefined,
  vars: { business_name: string; email: string },
  signature?: SavedSignature | null,
): string {
  const sig = signature ?? { plain: "", html: "" };
  const sigHtmlMerged = sig.html.trim() ? mergeTemplate(sig.html.trim(), vars) : "";
  const sigPlainMerged = sig.plain.trim() ? mergeTemplate(sig.plain.trim(), vars) : "";
  const textMerged = mergeTemplate(bodyText, vars);
  const sigFragment = buildSignatureAppendFragment(sigHtmlMerged, sigPlainMerged);

  if (bodyHtml && bodyHtml.trim()) {
    let h = mergeTemplate(bodyHtml.trim(), vars);
    h = appendBeforeBodyClose(h, sigFragment);
    return h;
  }

  const linkedBody = linkifyPlainTextToHtmlContent(textMerged);
  const paras = `<p>${linkedBody.replace(/\n/g, "</p><p>")}</p>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${paras}${sigFragment}</body></html>`;
}
