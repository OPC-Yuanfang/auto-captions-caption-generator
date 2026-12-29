import type { ReactNode } from "react";

import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import CaptionTool from "./CaptionTool";
import { renderInline } from "@/lib/inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

const ui = uiStringsFor("en");

type Sec = {
  id?: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  aside?: AsideSpec;
  /** A section note that reads in the beside column when the body is a short lead. */
  asideText?: string;
};

/** The figure beside a section's prose: a mini flow, destination chips, a code panel or cue rows. */
type AsideSpec =
  | { kind: "flow"; steps: string[]; caption?: string }
  | { kind: "chips"; chips: string[]; caption?: string }
  | { kind: "code"; label?: string; code: string; caption?: string }
  | { kind: "transcript"; block: string; caption?: string };
type Faq = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

/**
 * A body block whose lines open with a backticked code span (`code` ← note)
 * renders as the guide's cue rows; prose blocks render as body copy.
 */
function annotatedBlock(block: string, keyPrefix: string): ReactNode {
  if (!block.includes("`")) {
    return (
      <p className="ss-body" key={keyPrefix}>
        {renderInline(block, keyPrefix)}
      </p>
    );
  }
  return (
    <div className="ss-guide-transcript" key={keyPrefix}>
      {block.split("\n").map((line, i) => {
        const m = /^`([^`]*)`\s*(.*)$/.exec(line.trim());
        if (!m) {
          return (
            <p className="ss-body" key={`${keyPrefix}-${i}`}>
              {renderInline(line, `${keyPrefix}-${i}`)}
            </p>
          );
        }
        return (
          <div className="ss-guide-cue" key={`${keyPrefix}-${i}`}>
            <code className="ss-guide-ts">{m[1]}</code>
            <span className="ss-guide-text">{annotatedInline(m[2], `${keyPrefix}-t${i}`)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Inline annotation text: backticked spans render as code; the rest stays as written. */
function annotatedInline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(`[^`]*`)/g).map((seg, i) =>
    seg.length > 1 && seg.startsWith("`") && seg.endsWith("`") ? (
      <code key={`${keyPrefix}-${i}`}>{seg.slice(1, -1)}</code>
    ) : (
      <span key={`${keyPrefix}-${i}`}>{renderInline(seg, `${keyPrefix}-l${i}`)}</span>
    ),
  );
}

/** Section bodies may carry several paragraphs; item bodies may carry annotated cue blocks. */
function paragraphs(body: string, keyPrefix: string): ReactNode[] {
  return body.split("\n\n").map((block, i) => (
    <p className={i === 0 ? "ss-lead lead" : "ss-body"} key={`${keyPrefix}-${i}`}>
      {renderInline(block, `${keyPrefix}-${i}`)}
    </p>
  ));
}

function itemBody(body: string, keyPrefix: string): ReactNode[] {
  return body.split("\n\n").map((block, i) => annotatedBlock(block, `${keyPrefix}-${i}`));
}

/** A section's aside figure, so its prose never sits in a lone half-width column. */
function AsideFigure({ aside, keyPrefix }: { aside: AsideSpec; keyPrefix: string }) {
  return (
    <figure className="ss-vis">
      {aside.kind === "flow" ? (
        <div className="ss-vis-flow">
          {aside.steps.map((step, i) => (
            <div className="ss-vis-step" key={i}>{step}</div>
          ))}
        </div>
      ) : aside.kind === "chips" ? (
        <div className="ss-vis-chips">
          {aside.chips.map((chip, i) => (
            <span className="ss-vis-chip" key={i}>{chip}</span>
          ))}
        </div>
      ) : aside.kind === "code" ? (
        <div className="ss-vis-codepanel">
          {aside.label ? <div className="ss-vis-codelabel">{aside.label}</div> : null}
          <pre>{aside.code}</pre>
        </div>
      ) : (
        annotatedBlock(aside.block, keyPrefix)
      )}
      {aside.caption ? <figcaption>{aside.caption}</figcaption> : null}
    </figure>
  );
}

/**
 * /srt-file-generator/ — the frozen content page for the timed-file search
 * intent. Same chrome, type, palette and section components as the guide and
 * the home page; the site's own browser caption tool sits below the hero and
 * exports the SRT file the page talks about. No new tool, no sign-in, no
 * upload to a server, no price.
 */
export default function SrtFileGeneratorPage({ content, config }: NativeRouteProps) {
  const c = content as unknown as {
    h1?: string;
    heroText?: string;
    sections?: Sec[];
    faq?: Faq[];
    faqTitle?: string;
    closing?: { title?: string; body?: string; actionLabel?: string; actionHref?: string };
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
          <h1>{c.h1}</h1>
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
        </section>

        <CaptionTool ui={ui} />
        {c.heroText ? <p className="ss-hero-lead ss-tool-intro">{c.heroText}</p> : null}

        {sections.map((s) => {
          const items = s.items ?? [];
          const band = items.length > 0;
          // Layout's Section shape: prose in .ss-flow, a figure beside it so no
          // lone half-width column is left; multiple items render as the
          // full-width card row below, a single annotated item as the figure.
          const asideFigure = s.aside ? (
            <AsideFigure aside={s.aside} keyPrefix={`aside-${s.id ?? "sec"}`} />
          ) : null;
          // A section's single annotated item is its worked example: the short
          // prose leads above it and it spans the full measure — the 20rem
          // aside column would wrap the wide cue timecodes into cramped rows.
          const workedExample = !s.aside && items.length === 1 ? (
            <figure className="ss-vis">
              {itemBody(items[0].body, `item-${items[0].title.slice(0, 16)}`)}
              <figcaption>{items[0].title}</figcaption>
            </figure>
          ) : null;
          // A section's own note reads in the beside column when its body is a
          // short lead plus a list: prose and note share the row, so the row
          // never leaves an empty half-width column.
          const asideText = s.asideText ? (
            <div className="ss-flow">
              {s.asideText.split("\n\n").map((block, i) => (
                <p className="ss-body" key={`${s.id ?? "sec"}-aside-${i}`}>
                  {renderInline(block, `${s.id ?? "sec"}-aside-${i}`)}
                </p>
              ))}
            </div>
          ) : null;
          return (
            <section
              key={s.id ?? s.title}
              className={`ss-section ss-lines${band ? " ss-band" : ""}`}
              id={s.id ?? undefined}
              aria-labelledby={s.id ? `${s.id}-title` : undefined}
            >
              <div className="ss-container">
                <div className="ss-head">
                  <h2 id={s.id ? `${s.id}-title` : undefined}>{s.title}</h2>
                </div>
                {s.body || asideFigure || workedExample ? (
                  <div className="ss-body" data-aside={asideFigure || asideText ? "" : undefined}>
                    <div className="ss-flow">
                      {s.body ? paragraphs(s.body, `${s.id ?? "sec"}-body`) : null}
                      {workedExample}
                    </div>
                    {asideFigure ? <div className="ss-flow">{asideFigure}</div> : null}
                    {asideText}
                  </div>
                ) : null}
                {items.length > 1 ? (
                  <div className="ss-cards" data-columns="2">
                    {items.map((item) => (
                      <div className="ss-card" key={item.title}>
                        <strong>{item.title}</strong>
                        <div>{itemBody(item.body, `item-${item.title.slice(0, 16)}`)}</div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </section>
          );
        })}

        <section className="ss-section ss-lines" id="related-pages" aria-labelledby="related-pages-title">
          <div className="ss-container">
            <div className="ss-head">
              <h2 id="related-pages-title">Related page</h2>
              <p className="ss-body">
                The SRT stays a separate file that the player or platform renders, so every destination above can still
                switch captions on or off, re-time them, or re-style them by editing this one file. The guide on{" "}
                <a href="/burned-in-subtitles/">burned-in subtitles</a> covers the other route, and one limit decides it
                before you click over: burned text is pixels, and no editor edits or re-times it afterwards — you would
                re-export from the clean video — so make sure the destination really cannot take a sidecar file first. If your destination is
                YouTube, the{" "}
                <a href="/add-subtitles-to-youtube-video/">YouTube subtitle upload guide</a> walks the four
                Studio steps that hand this file to a video, and covers the fixes for a track that won't show.
              </p>
            </div>
          </div>
        </section>

        {faq.length ? (
          <section className="ss-section ss-lines" id="faq">
            <div className="ss-container">
              <h2>{c.faqTitle ?? ui.faqTitle}</h2>
              <div className="ss-faq">
                {faq.map((f) => (
                  <details className="ss-faq-item" key={f.question} open={f === faq[0]}>
                    <summary>{f.question}</summary>
                    <p className="ss-body">{renderInline(f.answer, `srt-faq-${f.question.slice(0, 12)}`)}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {c.closing?.title ? (
          <section className="ss-section ss-lines" id="back-to-tool" aria-labelledby="back-to-tool-title">
            <div className="ss-container">
              <div className="ss-head">
                <h2 id="back-to-tool-title">{c.closing.title}</h2>
                {c.closing.body ? <p className="ss-body">{renderInline(c.closing.body, "srt-closing-body")}</p> : null}
                {c.closing.actionLabel ? (
                  <a className="ss-primary ss-primary-link" href={c.closing.actionHref ?? "#tool"}>
                    {c.closing.actionLabel}
                  </a>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
