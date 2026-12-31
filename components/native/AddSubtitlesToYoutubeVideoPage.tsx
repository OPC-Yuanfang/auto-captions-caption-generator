import type { ReactNode } from "react";

import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderInline } from "@/lib/inline";
import type { NativeRouteProps } from "./registry";

type Sec = { id?: string; title?: string; body?: string; items?: { title: string; body: string }[] };
type Faq = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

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
  const steps = sec("steps");
  /** Prose-only sections, in content order: every section not rendered explicitly above. */
  const explicitIds = new Set(["steps", "faq-lead"]);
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
                    <p className="ss-body">{renderInline(f.answer, `yfaq-${i}`)}</p>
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
                Still need the caption file itself? The{" "}
                <a href="/srt-file-generator/">SRT file generator</a> transcribes your video&apos;s speech into a
                timed, editable SRT free, in your browser, with no sign-up — the file the Studio steps above upload.
              </p>
              <p className="ss-body">
                Covering more than YouTube? <a href="/how-to-add-captions-to-a-video/">How to Add Captions to a Video</a>{" "}
                walks the whole flow — styling, burned-in vs sidecar exports and the pre-publish check — and{" "}
                <a href="/burned-in-subtitles/">How to Add Burned-In Subtitles to a Video</a> takes the route for
                platforms without a caption upload.
              </p>
              <p className="ss-body">
                The caption file you upload here is free — the browser tier transcribes, edits and downloads your SRT
                with no account and no watermark. If a video outgrows the free tier&apos;s file limit, the{" "}
                <a href="/pricing/">pricing page</a> shows what the paid cloud pass adds and what each plan costs.
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
