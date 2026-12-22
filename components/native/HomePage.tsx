import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import CaptionTool from "./CaptionTool";
import { renderInline } from "@/lib/inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

const ui = uiStringsFor("en");

type Img = { src?: string; alt?: string; caption?: string; credit?: string; sourceUrl?: string };
type VisTable = { type: "table"; caption?: string; head?: string[]; rows: string[][] };
type VisCompare = {
  type: "compare";
  caption?: string;
  left: { label: string; steps: string[] };
  right: { label: string; steps: string[] };
};
type VisCode = { type: "code"; caption?: string; panels: { label: string; text: string }[] };
type VisChips = { type: "chips"; caption?: string; items: string[] };
type VisFlow = { type: "flow"; caption?: string; steps: string[] };
type Visual = VisTable | VisCompare | VisCode | VisChips | VisFlow;
type Sec = {
  id?: string;
  title?: string;
  body?: string;
  points?: string[];
  visual?: Visual;
  steps?: { title: string; body: string }[];
  items?: { title: string; body: string }[];
  image?: Img;
};
type Faq = { question: string; answer: string };
type Cta = { label: string; href: string; primary?: boolean };

export default function HomePage({ content, config }: NativeRouteProps) {
  const c = content as unknown as {
    h1?: string;
    dateModified?: string;
    heroText?: string;
    sections?: Sec[];
    faq?: Faq[];
    ctas?: Cta[];
    hero?: Img;
  };
  const sections = c.sections ?? [];
  const toolBody = sections.find((s) => s.id === "tool")?.body;
  const contentSections = sections.filter((s) => s.id !== "tool");
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];

  const figure = (img: Img | undefined, ratio: { w: number; h: number }) =>
    img?.src ? (
      <figure className="ss-media">
        <img src={img.src} alt={img.alt ?? ""} loading="lazy" width={ratio.w} height={ratio.h} />
        <figcaption>
          {img.caption}
          {img.credit ? (
            <>
              {" · "}
              <a href={img.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
                {img.credit}
              </a>
            </>
          ) : null}
        </figcaption>
      </figure>
    ) : null;

  const visualFigure = (v: Visual | undefined, key: string) => {
    if (!v) return null;
    return (
      <figure className="ss-vis" key={key}>
        {v.type === "table" ? (
          <div className="ss-scroll">
            <table className="ss-vis-table">
              {v.head?.length ? (
                <thead>
                  <tr>
                    {v.head.map((h, i) =>
                      h ? (
                        <th key={i} scope="col">{h}</th>
                      ) : (
                        <th key={i} scope="col"><span className="ss-visually-hidden">What</span></th>
                      ),
                    )}
                  </tr>
                </thead>
              ) : null}
              <tbody>
                {v.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) =>
                      j === 0 ? (
                        <th key={j} scope="row">{cell}</th>
                      ) : (
                        <td key={j}>{cell}</td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {v.type === "compare" ? (
          <div className="ss-vis-compare">
            {[v.left, v.right].map((col, i) => (
              <div className={`ss-vis-col${i === 1 ? " ss-vis-col-alt" : ""}`} key={col.label}>
                <div className="ss-vis-col-label">{col.label}</div>
                <ol className="ss-vis-flowlist">
                  {col.steps.map((st, j) => (
                    <li className="ss-vis-step" key={j}>{st}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        ) : null}
        {v.type === "code" ? (
          <div className="ss-vis-code">
            {v.panels.map((p, i) => (
              <div className="ss-vis-codepanel" key={p.label}>
                <div className="ss-vis-codelabel">{p.label}</div>
                <pre>{p.text}</pre>
              </div>
            ))}
          </div>
        ) : null}
        {v.type === "chips" ? (
          <div className="ss-vis-chips">
            {v.items.map((it, i) => (
              <span className="ss-vis-chip" key={i}>{it}</span>
            ))}
          </div>
        ) : null}
        {v.type === "flow" ? (
          <div className="ss-vis-flow">
            {v.steps.map((st, i) => (
              <span className="ss-vis-step" key={i}>{st}</span>
            ))}
          </div>
        ) : null}
        {v.caption ? <figcaption>{v.caption}</figcaption> : null}
      </figure>
    );
  };

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <header className="ss-hero">
          <div className="ss-hero-head">
            <h1>{c.h1}</h1>
            {c.dateModified ? <p className="ss-small">Last updated {c.dateModified}</p> : null}
          </div>
        </header>

        <CaptionTool ui={ui} note={toolBody} />
        {c.heroText ? <p className="ss-hero-lead ss-tool-intro">{c.heroText}</p> : null}

        {contentSections.map((s) => {
          const steps = s.steps ?? [];
          const items = s.items ?? [];
          const band = items.length > 0;
          return (
            <section key={s.id ?? s.title} className={`ss-section${band ? " ss-band" : " ss-full"}`} id={s.id ?? undefined}>
              <div className="ss-container">
                {steps.length ? (
                  <div className="ss-split">
                    <div className="ss-split-main">
                      <h2 className="ss-head">{s.title}</h2>
                      {s.body ? <p className="ss-body">{renderInline(s.body, `${s.id ?? "sec"}-body`)}</p> : null}
                      <ol className="ss-steps">
                        {steps.map((st) => {
                          const dot = st.body.indexOf(". ");
                          const lead = dot === -1 ? st.body : st.body.slice(0, dot + 1);
                          const rest = dot === -1 ? "" : st.body.slice(dot + 2);
                          return (
                            <li key={st.title}>
                              <strong>{st.title}</strong>
                              <span className="ss-step-lead">{lead}</span>
                              {rest ? (
                                <span className="ss-step-rest">{renderInline(rest, `step-${st.title.slice(0, 16)}`)}</span>
                              ) : null}
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                    {figure(s.image, { w: 720, h: 540 })}
                  </div>
                ) : (
                  <>
                    <h2 className="ss-head">{s.title}</h2>
                    {s.visual && !items.length ? (
                      /* Layout's Section shape: the figure shares the row with
                         the prose, so a prose section never leaves an empty
                         half beside it. */
                      <div className="ss-body" data-aside="">
                        <div className="ss-flow">
                          {s.body ? <p className="ss-body">{renderInline(s.body, `${s.id ?? "sec"}-body`)}</p> : null}
                          {s.points?.length ? (
                            <ol className="ss-points">
                              {s.points.map((p, i) => (
                                <li key={i}>{renderInline(p, `${s.id ?? "sec"}-pt-${i}`)}</li>
                              ))}
                            </ol>
                          ) : null}
                        </div>
                        <div className="ss-flow">{visualFigure(s.visual, `${s.id ?? "sec"}-vis`)}</div>
                      </div>
                    ) : (
                      <div className="ss-flow">
                        {s.body ? <p className="ss-body">{renderInline(s.body, `${s.id ?? "sec"}-body`)}</p> : null}
                        {visualFigure(s.visual, `${s.id ?? "sec"}-vis`)}
                        {s.points?.length ? (
                          <ol className="ss-points">
                            {s.points.map((p, i) => (
                              <li key={i}>{renderInline(p, `${s.id ?? "sec"}-pt-${i}`)}</li>
                            ))}
                          </ol>
                        ) : null}
                        {items.length ? (
                          <div className="ss-set">
                            <div className="ss-cards" data-columns="2">
                              {items.map((item) => (
                                <div className="ss-card" key={item.title}>
                                  <strong>{item.title}</strong>
                                  <span>{renderInline(item.body, `item-${item.title.slice(0, 16)}`)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          );
        })}

        {faq.length ? (
          <section className="ss-section ss-full" id="faq">
            <div className="ss-container">
              <h2 className="ss-head">{ui.faqTitle}</h2>
              <div className="ss-faq">
                {faq.map((f) => (
                  <details className="ss-faq-item" key={f.question}>
                    <summary>{f.question}</summary>
                    <p className="ss-body">{renderInline(f.answer, `faq-${f.question.slice(0, 12)}`)}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <section className="ss-section ss-band ss-closing" id="closing" aria-label={ctas[0]?.label}>
          <div className="ss-container ss-actions">
            {ctas.map((cta, i) =>
              cta.primary ? (
                <a key={i} className="ss-primary ss-primary-link" href="#tool">
                  {cta.label}
                </a>
              ) : (
                <a key={i} className="ss-quiet" href={cta.href}>
                  {cta.label}
                </a>
              ),
            )}
            <p className="ss-tool-note">
              Prefer a walkthrough first? Read{" "}
              <a href="/how-to-add-captions-to-a-video/">How to Add Captions to a Video</a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
