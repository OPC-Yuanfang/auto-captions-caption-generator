import type { ReactNode } from "react";

import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderInline } from "@/lib/inline";
import type { NativeRouteProps } from "./registry";

type Sec = { id?: string; title?: string; body?: string; items?: { title: string; body: string }[] };
type Faq = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

/** **bold** spans inside frozen copy render as strong; the words stay as written. */
function bold(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((seg, i) =>
    seg.startsWith("**") && seg.endsWith("**") ? <strong key={i}>{seg.slice(2, -2)}</strong> : seg,
  );
}

/**
 * Frozen item bodies in the "example" section carry a raw transcript: a
 * backticked SRT timestamp line, a blank line, then that cue's caption line.
 * Render each cue as a timestamp + text row; prose blocks render as body copy.
 */
function transcript(body: string, keyPrefix: string): ReactNode[] {
  return body.split("\n\n").map((block, i) => {
    const key = `${keyPrefix}-${i}`;
    if (block.startsWith("`")) {
      const nl = block.indexOf("\n");
      const ts = block.slice(1, nl === -1 ? undefined : nl).replace(/`$/, "");
      const line = nl === -1 ? "" : block.slice(nl + 1);
      return (
        <div className="ss-guide-cue" key={key}>
          <code className="ss-guide-ts">{ts}</code>
          <span className="ss-guide-text">{bold(line)}</span>
        </div>
      );
    }
    return (
      <p className="ss-body" key={key}>
        {renderInline(block, key)}
      </p>
    );
  });
}

/**
 * Section bodies may carry several paragraphs (a lead, then prose or a
 * numbered list); render each block as its own paragraph instead of letting
 * the newlines collapse into one run-on block.
 */
function paragraphs(body: string, keyPrefix: string): ReactNode[] {
  return body.split("\n\n").map((block, i) => (
    <p className={i === 0 ? "ss-lead lead" : "ss-body"} key={`${keyPrefix}-${i}`}>
      {renderInline(block, `${keyPrefix}-${i}`)}
    </p>
  ));
}

export default function HowToAddCaptionsPage({ content, config }: NativeRouteProps) {
  const c = content as unknown as {
    h1?: string;
    heroText?: string;
    sections?: Sec[];
    faq?: Faq[];
    ctas?: Cta[];
  };
  const sections = c.sections ?? [];
  const sec = (id: string) => sections.find((s) => s.id === id);
  const steps = sec("steps");
  const example = sec("example");
  const exportSec = sec("export");
  /** Prose-only sections, in content order: every section not rendered explicitly above. */
  const explicitIds = new Set(["steps", "example", "export", "faq-lead"]);
  const prose = sections.filter((s): s is Sec & { id: string } => Boolean(s.id && !explicitIds.has(s.id)));
  const faqSec = sec("faq-lead");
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

        {steps ? (
          <section className="ss-section" id={steps.id} aria-labelledby="steps-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="steps-title">{steps.title}</h2>
                <p className="ss-lead lead">{renderInline(steps.body ?? "", "steps-body")}</p>
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="3">
                  {(steps.items ?? []).map((item) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <span>{renderInline(item.body, `steps-${item.title.slice(0, 12)}`)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {example ? (
          <section className="ss-section ss-band" id={example.id} aria-labelledby="example-title" data-reading="">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="example-title">{example.title}</h2>
                <p className="ss-lead lead">{renderInline(example.body ?? "", "example-body")}</p>
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="2">
                  {(example.items ?? []).map((item) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <div className="ss-guide-transcript">{transcript(item.body, `ex-${item.title.slice(0, 6)}`)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {exportSec ? (
          <section className="ss-section" id={exportSec.id} aria-labelledby="export-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="export-title">{exportSec.title}</h2>
                {paragraphs(exportSec.body ?? "", "export-body")}
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="2">
                  {(exportSec.items ?? []).map((item) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <span>{renderInline(item.body, `export-${item.title.slice(0, 12)}`)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {prose.map((s) => (
          <section className="ss-section" id={s.id} aria-labelledby={`${s.id}-title`} key={s.id}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id={`${s.id}-title`}>{s.title}</h2>
                {paragraphs(s.body ?? "", `${s.id}-body`)}
              </div>
            </div>
          </section>
        ))}

        {faqSec && faq.length ? (
          <section className="ss-section" id={faqSec.id} aria-labelledby="faq-lead-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="faq-lead-title">{faqSec.title}</h2>
                {paragraphs(faqSec.body ?? "", "faq-lead-body")}
              </div>
              <div className="ss-faq">
                {faq.map((f, i) => (
                  <details className="ss-faq-item" key={f.question} open={i === 0}>
                    <summary>{f.question}</summary>
                    <p className="ss-body">{renderInline(f.answer, `gfaq-${i}`)}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}
        <section className="ss-section" id="related-pages" aria-labelledby="related-pages-title">
          <div className="ss-container">
            <div className="ss-head">
              <h2 id="related-pages-title">Related pages</h2>
              <p className="ss-body">
                Deciding between CapCut&apos;s built-in auto captions and a browser tool?{" "}
                <a href="/capcut-auto-captions/">CapCut Auto Captions vs a Free Browser Caption Generator</a> compares
                both routes step by step, with the export differences that matter.
              </p>
              <p className="ss-body">
                Need the captions drawn into the picture itself — a mute-autoplay feed, one self-contained file?{" "}
                <a href="/burned-in-subtitles/">How to Add Burned-In Subtitles to a Video</a> walks the burn-in route
                with the same free generator.
              </p>
              <p className="ss-body">
                Uploading to YouTube specifically?{" "}
                <a href="/add-subtitles-to-youtube-video/">How to Add Subtitles to a YouTube Video</a> takes a
                ready-made SRT through YouTube Studio&apos;s four-step upload.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
