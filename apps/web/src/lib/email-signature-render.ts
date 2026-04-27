import { linkifyPlainTextToHtmlContent } from "@/lib/linkify-plain-html";

const SIG_WRAP =
  "margin-top:1.25em;padding-top:1em;border-top:1px solid #e4e4e7";

/** HTML fragment appended after the campaign body (before tracking wraps). */
export function buildSignatureAppendFragment(sigHtmlMerged: string, sigPlainMerged: string): string {
  if (sigHtmlMerged.trim()) {
    return `<div style="${SIG_WRAP}">${sigHtmlMerged}</div>`;
  }
  if (sigPlainMerged.trim()) {
    return `<div style="${SIG_WRAP}">${linkifyPlainTextToHtmlContent(sigPlainMerged)}</div>`;
  }
  return "";
}
