import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import CaptionTool from "./CaptionTool";
import { renderInline } from "@/lib/inline";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

const ui = uiStringsFor("en");

type Img = { src?: string; alt?: string; caption?: string; credit?: string; sourceUrl?: string };
type Sec = {
  id?: string;
  title?: string;
  body?: string;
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

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <header className="ss-hero">
          <h1>{c.h1}</h1>
          {c.dateModified ? <p className="ss-small">Last updated {c.dateModified}</p> : null}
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
                      <h2>{s.title}</h2>
                      {s.body ? <p className="ss-body">{renderInline(s.body, `${s.id ?? "sec"}-body`)}</p> : null}
                      <ol className="ss-steps">
                        {steps.map((st) => (
                          <li key={st.title}>
                            <strong>{st.title}</strong>
                            <span>{renderInline(st.body, `step-${st.title.slice(0, 16)}`)}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    {figure(s.image, { w: 720, h: 540 })}
                  </div>
                ) : (
                  <>
                    <h2>{s.title}</h2>
                    {s.body ? <p className="ss-body">{renderInline(s.body, `${s.id ?? "sec"}-body`)}</p> : null}
                    {items.length ? (
                      <div className="ss-cards" data-columns="2">
                        {items.map((item) => (
                          <div className="ss-card" key={item.title}>
                            <strong>{item.title}</strong>
                            <span>{renderInline(item.body, `item-${item.title.slice(0, 16)}`)}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </section>
          );
        })}

        {faq.length ? (
          <section className="ss-section" id="faq">
            <div className="ss-container">
              <h2>{ui.faqTitle}</h2>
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
