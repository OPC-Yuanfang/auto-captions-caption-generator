import type { ReactNode } from "react";

import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderInline } from "@/lib/inline";
import type { NativeRouteProps } from "./registry";

type Sec = { id?: string; title?: string; body?: string; items?: { title: string; body: string }[] };
type Faq = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

/**
 * Section bodies may carry several paragraphs (a lead, then prose); render
 * each block as its own paragraph instead of letting the newlines collapse
 * into one run-on block.
 */
function paragraphs(body: string, keyPrefix: string): ReactNode[] {
  return body.split("\n\n").map((block, i) => (
    <p className={i === 0 ? "ss-lead lead" : "ss-body"} key={`${keyPrefix}-${i}`}>
      {renderInline(block, `${keyPrefix}-${i}`)}
    </p>
  ));
}

/**
 * A route card body in "side-by-side" is a numbered step list ("1. …" per
 * line), then trailing prose after a blank line. The steps render as a
 * scannable ordered list; the prose renders as body copy. The words stay as
 * written.
 */
function routeBody(body: string, keyPrefix: string): ReactNode[] {
  const blocks = body.split("\n\n");
  const steps: string[] = [];
  const prose: string[] = [];
  let inSteps = true;
  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.trim().length > 0);
    if (inSteps && lines.length > 0 && lines.every((line) => /^\d+\.\s/.test(line))) {
      steps.push(...lines.map((line) => line.replace(/^\d+\.\s*/, "")));
    } else {
      inSteps = false;
      prose.push(block);
    }
  }
  const nodes: ReactNode[] = [];
  if (steps.length) {
    nodes.push(
      <ol className="ss-steps" key={`${keyPrefix}-steps`}>
        {steps.map((step, i) => (
          <li key={i}>{renderInline(step, `${keyPrefix}-step-${i}`)}</li>
        ))}
      </ol>,
    );
  }
  prose.forEach((block, i) => {
    nodes.push(
      <p className="ss-body" key={`${keyPrefix}-prose-${i}`}>
        {renderInline(block, `${keyPrefix}-prose-${i}`)}
      </p>,
    );
  });
  return nodes;
}

export default function CapCutAutoCaptionsPage({ content, config }: NativeRouteProps) {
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
        <section className="ss-hero ss-lines" aria-label={c.h1}>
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

        {sections.map((s) =>
          s.id === "capcut-strengths" ? (
          <section className="ss-section ss-lines" id={s.id} aria-labelledby="capcut-strengths-title" key={s.id}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="capcut-strengths-title">{s.title}</h2>
                {paragraphs(s.body ?? "", "strengths-body")}
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="3">
                  {(s.items ?? []).map((item, si) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <span>{renderInline(item.body, `strengths-${si}`)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
          ) : s.id === "side-by-side" ? (
          <section className="ss-section ss-band" id={s.id} aria-labelledby="side-by-side-title" key={s.id}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="side-by-side-title">{s.title}</h2>
                {paragraphs(s.body ?? "", "side-body")}
              </div>
              <div className="ss-set">
                <div className="ss-cards" data-columns="2">
                  {(s.items ?? []).map((item, ri) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <div>{routeBody(item.body, `route-${ri}`)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
          ) : (
          <section className="ss-section ss-lines" id={s.id} aria-labelledby={`${s.id}-title`} key={s.id}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id={`${s.id}-title`}>{s.title}</h2>
                {paragraphs(s.body ?? "", `${s.id}-body`)}
              </div>
            </div>
          </section>
        ))}

        {faq.length ? (
          <section className="ss-section ss-lines" id="faq" aria-labelledby="faq-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="faq-title">Frequently asked questions</h2>
              </div>
              <div className="ss-faq">
                {faq.map((f, i) => (
                  <details className="ss-faq-item" key={f.question} open={i === 0}>
                    <summary>{f.question}</summary>
                    <p className="ss-body">{renderInline(f.answer, `cfaq-${i}`)}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
