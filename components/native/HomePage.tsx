import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText, SectionBlocks, FaqList } from "@/components/site/PageBlocks";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageSection } from "@/lib/content";
import CaptionTool from "./CaptionTool";
import type { NativeRouteProps } from "./registry";

export default function HomePage({ content, config }: NativeRouteProps) {
  const c = content;
  const ui = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="page-main">
        <div className="container">
          <div className="page-head">
            <h1 className="page-title">
              {c.h1.replace(/\s*Generator$/, "").trim()}{" "}
              <span className="karaoke-word">Generator</span>
            </h1>
            <p className="lede">
              <RichText text={c.heroText.split(" Style the text")[0]} />
            </p>
          </div>
          <div className="tool-mount" id="tool">
            <CaptionTool ui={ui} />
          </div>
          <p className="lede lede-after">
            <RichText text={`Style the text${c.heroText.split(" Style the text")[1] ?? ""}`} />
          </p>
          {c.sections
            .filter((s: PageSection) => s.id !== "closing")
            .map((s: PageSection) => (
              <section key={s.id} id={s.id} className="section">
                <h2 className="section-title">{s.title}</h2>
                {s.body ? (
                  <p className="section-body"><RichText text={s.body} /></p>
                ) : null}
                {s.steps?.length ? (
                  <ol className="point-list step-list">
                    {s.steps.map((st) => (
                      <li key={st.title}>
                        <strong>{st.title}</strong> — <RichText text={st.body} />
                      </li>
                    ))}
                  </ol>
                ) : null}
                {s.items?.length ? (
                  <ul className="point-list">
                    {s.items.map((it) => (
                      <li key={it.title}>
                        <strong>{it.title}</strong> — <RichText text={it.body} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          {c.faq?.length ? (
            <section id="faq" className="section">
              <h2 className="section-title">Frequently asked questions</h2>
              <FaqList faq={c.faq} />
            </section>
          ) : null}
          {c.sections
            .filter((s: PageSection) => s.id === "closing")
            .map((s: PageSection) => (
              <section key={s.id} id={s.id} className="section closing-section">
                <h2 className="section-title">{s.title}</h2>
                {s.body ? (
                  <p className="section-body"><RichText text={s.body} /></p>
                ) : null}
                {c.ctas?.length ? (
                  <div className="closing-actions">
                    {c.ctas.map((cta) => (
                      <a
                        key={cta.label}
                        className={cta.primary ? "cta-primary" : "cta-secondary"}
                        href={cta.href === "/" ? "#tool" : cta.href}
                      >
                        {cta.label}
                      </a>
                    ))}
                  </div>
                ) : null}
              </section>
            ))}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
