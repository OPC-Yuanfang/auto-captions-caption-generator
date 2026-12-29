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
 * Frozen item bodies in the worked-example section carry a raw transcript: a
 * backticked SRT timestamp line, then that cue's caption line. Render each cue
 * as a timestamp + text row; prose blocks render as body copy.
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
 * Section bodies may carry several paragraphs; render each block as its own
 * paragraph instead of letting the newlines collapse into one run-on block.
 */
function paragraphs(body: string, keyPrefix: string): ReactNode[] {
  return body.split("\n\n").map((block, i) => (
    <p className={i === 0 ? "ss-lead lead" : "ss-body"} key={`${keyPrefix}-${i}`}>
      {renderInline(block, `${keyPrefix}-${i}`)}
    </p>
  ));
}

export default function AddSubtitlesToYoutubeVideoPage({ content, config }: NativeRouteProps) {
  const c = content as unknown as {
    h1?: string;
    heroText?: string;
    sections?: Sec[];
    faq?: Faq[];
    ctas?: Cta[];
  };
  const sections = c.sections ?? [];
  const sec = (id: string) => sections.find((s) => s.id === id);
  const steps = sec("studio-steps");
  const example = sec("worked-example");
  const fixes = sec("not-showing");
  /** Prose-only sections, in content order: every section not rendered explicitly above. */
  const explicitIds = new Set(["studio-steps", "worked-example", "not-showing"]);
  const prose = sections.filter((s): s is Sec & { id: string } => Boolean(s.id && !explicitIds.has(s.id)));
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="ss-hero" aria-label={c.h1}>
          <div className="ss-container">
            <h1>{c.h1}</h1>
            <p className="ss-hero-lead">{renderInline(c.heroText ?? "", "hero")}</p>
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
          <section className="ss-section" id={steps.id} aria-labelledby="studio-steps-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="studio-steps-title">{steps.title}</h2>
                <p className="ss-lead lead">{renderInline(steps.body ?? "", "studio-steps-body")}</p>
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="4">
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
          <section className="ss-section ss-band" id={example.id} aria-labelledby="worked-example-title" data-reading="">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="worked-example-title">{example.title}</h2>
                <p className="ss-lead lead">{renderInline(example.body ?? "", "worked-example-body")}</p>
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="3">
                  {(example.items ?? []).map((item) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <div className="ss-guide-transcript">{transcript(item.body, `we-${item.title.slice(0, 6)}`)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {fixes ? (
          <section className="ss-section" id={fixes.id} aria-labelledby="not-showing-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="not-showing-title">{fixes.title}</h2>
                <p className="ss-lead lead">{renderInline(fixes.body ?? "", "not-showing-body")}</p>
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="2">
                  {(fixes.items ?? []).map((item) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <span>{renderInline(item.body, `fix-${item.title.slice(0, 12)}`)}</span>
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

        {faq.length ? (
          <section className="ss-section" id="faq" aria-labelledby="faq-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="faq-title">Frequently asked questions</h2>
              </div>
              <div className="ss-faq">
                {faq.map((f, i) => (
                  <details className="ss-faq-item" key={f.question} open={i === 0}>
                    <summary>{f.question}</summary>
                    <p className="ss-body">{renderInline(f.answer, `ytfaq-${i}`)}</p>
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
                Still need the subtitle file itself?{" "}
                <a href="/srt-file-generator/">The SRT file generator</a> builds a timed, numbered SRT from your video,
                free, entirely in your browser.
              </p>
              <p className="ss-body">
                Publishing to more places than YouTube?{" "}
                <a href="/how-to-add-captions-to-a-video/">How to Add Captions to a Video</a> walks every caption
                route, including the platforms that want the words drawn in.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
