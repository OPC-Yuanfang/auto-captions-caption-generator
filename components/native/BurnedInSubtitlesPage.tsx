import type { ReactNode } from "react";

import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderInline, renderInlineBold } from "@/lib/inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

const ui = uiStringsFor("en");

type Sec = { id?: string; title?: string; body?: string; items?: { title: string; body: string }[] };
type Faq = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

/**
 * Inline text from the frozen copy: links render via the shared renderer,
 * **bold** spans render strong, and a single *span* renders em — the words
 * stay exactly as written.
 */
function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((seg, i) => {
    const key = `${keyPrefix}-${i}`;
    if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
      return <strong key={key}>{renderInline(seg.slice(2, -2), key)}</strong>;
    }
    if (seg.startsWith("*") && seg.endsWith("*") && seg.length > 2) {
      return <em key={key}>{renderInline(seg.slice(1, -1), key)}</em>;
    }
    return renderInlineBold(seg, key);
  });
}

/**
 * Section bodies carry paragraphs, "- " bullet lists and "1. " numbered
 * lists, sometimes mixed inside one block ("Burn in when:" then bullets);
 * render each group as its own element. The first paragraph renders as the
 * section's lead when the caller asks for it.
 */
function bodyBlocks(body: string, keyPrefix: string, leadFirst = false): ReactNode[] {
  let firstPara = true;
  return body.split("\n\n").flatMap((block, bi) => {
    const key = `${keyPrefix}-${bi}`;
    const out: ReactNode[] = [];
    let para: string[] = [];
    let list: { ol: boolean; items: string[] } | null = null;
    let n = 0;
    const flushPara = () => {
      if (!para.length) return;
      const lead = leadFirst && firstPara;
      firstPara = false;
      const k = `${key}-p${n++}`;
      out.push(
        <p className={lead ? "ss-lead lead" : "ss-body"} key={k}>
          {inline(para.join(" "), k)}
        </p>,
      );
      para = [];
    };
    const flushList = () => {
      if (!list) return;
      const k = `${key}-l${n++}`;
      const items = list.items;
      out.push(
        list.ol ? (
          <ol className="ss-points" key={k}>
            {items.map((it, j) => (
              <li key={j}>
                <span className="ss-point-body">{inline(it, `${k}-${j}`)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <ul className="ss-points" key={k}>
            {items.map((it, j) => (
              <li key={j}>
                <span className="ss-point-body">{inline(it, `${k}-${j}`)}</span>
              </li>
            ))}
          </ul>
        ),
      );
      list = null;
    };
    for (const line of block.split("\n")) {
      if (line.startsWith("- ")) {
        flushPara();
        if (!list || list.ol) {
          flushList();
          list = { ol: false, items: [] };
        }
        if (list) list.items.push(line.slice(2));
      } else if (/^\d+\. /.test(line)) {
        flushPara();
        if (!list || !list.ol) {
          flushList();
          list = { ol: true, items: [] };
        }
        if (list) list.items.push(line.replace(/^\d+\. /, ""));
      } else {
        flushList();
        para.push(line);
      }
    }
    flushPara();
    flushList();
    return out;
  });
}

/** The section's first paragraph, as the lead beside its title. */
function leadOf(body: string, keyPrefix: string): ReactNode | null {
  const blocks = bodyBlocks(body, keyPrefix, true);
  const first = blocks[0];
  return first && typeof first === "object" && "props" in first
    ? (first as { props: { className?: string } }).props.className?.includes("ss-lead")
      ? first
      : null
    : null;
}

/**
 * A worked-example item body: prose blocks render as body copy; a block of
 * backticked lines renders as one cue row — index and timestamp in the
 * timecode cell, the caption text beside it, as in the guide's transcripts.
 */
function exampleBody(body: string, keyPrefix: string): ReactNode[] {
  return body.split("\n\n").map((block, i) => {
    const key = `${keyPrefix}-${i}`;
    if (!block.trim().startsWith("`")) {
      return (
        <p className="ss-body" key={key}>
          {inline(block, key)}
        </p>
      );
    }
    const lines = block.split("\n").map((l) => l.trim());
    const ts = lines
      .filter((l) => /^`[^`]*`$/.test(l))
      .map((l) => l.slice(1, -1))
      .join("  ");
    const text = lines.filter((l) => !/^`[^`]*`$/.test(l)).join(" ");
    return (
      <div className="ss-guide-cue" key={key}>
        <code className="ss-guide-ts">{ts}</code>
        <span className="ss-guide-text">{text}</span>
      </div>
    );
  });
}

/**
 * /burned-in-subtitles/ — the frozen content page for the burned-in
 * (hardcoded) captions intent. Same chrome, type, palette and section
 * components as the other guides; no new tool, no sign-in, no upload, no
 * price. Sections render in the content's own order.
 */
export default function BurnedInSubtitlesPage({ content, config }: NativeRouteProps) {
  const c = content as unknown as {
    h1?: string;
    heroText?: string;
    sections?: Sec[];
    faq?: Faq[];
    ctas?: Cta[];
  };
  const sections = c.sections ?? [];
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="ss-hero" aria-label={c.h1}>
          <div className="ss-container">
            <h1>{c.h1}</h1>
            <p className="ss-hero-lead">{c.heroText}</p>
            <div className="ss-actions ss-hero-actions">
              {ctas.map((cta, i) =>
                cta.primary ? (
                  <a key={i} className="ss-primary ss-primary-link" href={cta.href}>
                    {cta.label}
                  </a>
                ) : (
                  <a key={i} className="ss-quiet" href={cta.href}>
                    {cta.label}
                  </a>
                ),
              )}
            </div>
          </div>
        </section>

        {sections.map((s) => {
          if (!s.id) return null;
          const key = `${s.id}-body`;
          const isExample = s.id === "worked-example";
          const lead = leadOf(s.body ?? "", `${key}-lead`);
          const rest = bodyBlocks(s.body ?? "", key).slice(lead ? 1 : 0);
          return (
            <section
              className={isExample ? "ss-section ss-band" : "ss-section"}
              id={s.id}
              aria-labelledby={`${s.id}-title`}
              key={s.id}
            >
              <div className="ss-container">
                <div className="ss-head">
                  <h2 id={`${s.id}-title`}>{s.title}</h2>
                  {lead}
                </div>
                <div className="ss-body">
                  <div className="ss-flow">
                    {rest}
                    {isExample ? (
                      <div className="ss-set">
                        <div className="ss-cards" data-columns="2">
                          {(s.items ?? []).map((item) => (
                            <div className="ss-card" key={item.title}>
                              <strong>{item.title}</strong>
                              <div className="ss-guide-transcript">{exampleBody(item.body, `we-${item.title.slice(0, 6)}`)}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
          );
        })}

        {faq.length ? (
          <section className="ss-section ss-lines" id="faq" aria-labelledby="faq-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="faq-title">{ui.faqTitle}</h2>
              </div>
              <div className="ss-body">
                <div className="ss-faq">
                  {faq.map((f, i) => (
                    <details className="ss-faq-item" key={f.question} open={i === 0}>
                      <summary>{f.question}</summary>
                      <p className="ss-body">{renderInline(f.answer, `bf-${i}`)}</p>
                    </details>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <section className="ss-section ss-lines" id="related-pages" aria-labelledby="related-pages-title">
          <div className="ss-container">
            <div className="ss-head">
              <h2 id="related-pages-title">Related pages</h2>
              <p className="ss-body">
                Burning in is one of two routes. If your destination can render and toggle captions itself — YouTube, a
                searchable video, a talk you want in several languages — follow{" "}
                <a href="/how-to-add-captions-to-a-video/">How to Add Captions to a Video</a> with a sidecar file, and the{" "}
                <a href="/srt-file-generator/">SRT file generator</a> page covers the timed text file on its own.
              </p>
              <p className="ss-body">
                Burning captions in costs nothing on the free tier: the transcription, editing and watermark-free export
                all run in your browser. When your videos outgrow the free tier&apos;s file limit, the{" "}
                <a href="/pricing/">pricing page</a> lays out what the paid cloud pass adds and what each plan costs.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
