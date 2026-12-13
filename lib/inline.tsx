import type { ReactNode } from "react";

/**
 * Approved copy carries markdown-style links (`[label](href)`) inside body
 * text; render them as real anchors so a mentioned source or page is a link,
 * and leave every other character untouched.
 */
export function renderInline(text: string, keyPrefix = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const label = m[1];
    const href = m[2];
    const external = /^https?:\/\//.test(href);
    out.push(
      <a
        key={`${keyPrefix}-${i++}`}
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
      >
        {label}
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * The same markdown links as plain text: structured data (JSON-LD answers)
 * carries text only, so a link becomes its label.
 */
export function stripMarkdownLinks(text: string): string {
  return text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1");
}
