/** Escape text that will appear inside HTML text nodes (not raw tags we inject). */
export function escapeHtmlText(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function hrefAttrValue(href: string): string {
  return href.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

const HTTP_URL_RE = /https?:\/\/[^\s<]+/gi;

/** Hostname.tld[/path] when not already an http(s) URL (run after http placeholders). */
const HOSTNAME_URL_RE =
  /(?<![@\w/])((?:[a-z0-9](?:[-a-z0-9]{0,62}[a-z0-9])?\.)+(?:ca|com|org|net|io|edu|gov|dev|app|us|me|info|co\.uk))(?:\/[^\s<]*)?/gi;

/**
 * Turn plain text into safe HTML with clickable links.
 * http(s) URLs and common domain patterns (e.g. AidanFrost.ca) become <a href>.
 */
export function linkifyPlainTextToHtmlContent(plain: string): string {
  const slots: { href: string; label: string }[] = [];
  let n = 0;
  let s = plain;

  s = s.replace(HTTP_URL_RE, (raw) => {
    const id = n++;
    slots.push({ href: raw, label: raw });
    return `__M0L_${id}__`;
  });

  s = s.replace(HOSTNAME_URL_RE, (raw) => {
    const id = n++;
    slots.push({ href: `https://${raw}`, label: raw });
    return `__M0L_${id}__`;
  });

  s = escapeHtmlText(s);

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i]!;
    const token = `__M0L_${i}__`;
    const anchor = `<a href="${hrefAttrValue(slot.href)}">${escapeHtmlText(slot.label)}</a>`;
    if (!s.includes(token)) continue;
    s = s.replace(token, anchor);
  }

  return s;
}
