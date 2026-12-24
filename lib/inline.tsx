import type { ReactNode } from "react";

/**
 * Approved copy carries markdown-style links (`[label](href)`) inside body
 * text; render them as real anchors so a mentioned source or page is a link,
 * and leave every other character untouched.
 */
export function renderInline(text: string, keyPrefix = "i"): ReactNode[] {
  return renderMarked(text, keyPrefix, false);
}

/**
 * renderInline that also renders **bold** emphasis as strong: guide pages
 * whose frozen copy carries bold spans use it, everything else keeps
 * literal asterisks.
 */
export function renderInlineBold(text: string, keyPrefix = "i"): ReactNode[] {
  return renderMarked(text, keyPrefix, true);
}

/**
 * renderMarked renders a string as inline nodes. Links always render; bold
 * emphasis (`**label**`) renders only where structured answers ask for it
 * (renderAnswer), because other approved copy — SRT example lines on the
 * how-to page — carries literal asterisks that must keep showing.
 */
function renderMarked(text: string, keyPrefix: string, bold: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  const re = bold
    ? /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g
    : /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (bold && m[1] !== undefined) {
      out.push(<strong key={`${keyPrefix}-${i++}`}>{m[1]}</strong>);
      last = m.index + m[0].length;
      continue;
    }
    const label = bold ? m[2]! : m[1]!;
    const href = bold ? m[3]! : m[2]!;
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
 * An answer that may carry structure: paragraphs separated by blank lines,
 * with consecutive lines starting "- " grouped as a bullet list, so a long
 * answer can be scanned without losing a fact. Links render exactly as in
 * renderInline; a plain one-paragraph answer keeps the single <p> it is today.
 */
export function renderAnswer(text: string, keyPrefix = "a"): ReactNode {
  if (!text.includes("\n")) {
    return <p className="ss-body">{renderMarked(text, keyPrefix, true)}</p>;
  }
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  let block = 0;
  const flush = () => {
    if (!bullets.length) return;
    const items = bullets;
    bullets = [];
    blocks.push(
      <ul className="ss-points" key={`${keyPrefix}-ul-${block}`}>
        {items.map((item, itemIndex) => (
          <li key={itemIndex}>{renderMarked(item, `${keyPrefix}-${block}-${itemIndex}`, true)}</li>
        ))}
      </ul>,
    );
    block += 1;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    if (line.startsWith("- ")) {
      bullets.push(line.slice(2));
      continue;
    }
    flush();
    blocks.push(
      <p key={`${keyPrefix}-p-${block}`} className="ss-body">
        {renderMarked(line, `${keyPrefix}-${block}`, true)}
      </p>,
    );
    block += 1;
  }
  flush();
  // The wrapper stays .ss-faq-answer (frame.css gives the blocks their gap) but
  // not .ss-body: each paragraph and list is its own measured block, so a
  // structured answer is never one long run of text.
  return <div className="ss-faq-answer">{blocks}</div>;
}

/**
 * The same markdown links as plain text: structured data (JSON-LD answers)
 * carries text only, so a link becomes its label.
 */
export function stripMarkdownLinks(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1")
    // Bold markers shape the visible answer; structured data takes the words only.
    .replace(/\*\*([^*]+)\*\*/g, "$1");
}
