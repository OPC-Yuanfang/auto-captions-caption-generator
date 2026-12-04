import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionBlocks, FaqList } from "@/components/site/PageBlocks";
import type { NativeRouteProps } from "./registry";

// Legal pages are read top to bottom; the document is the layout.
export default function LegalDoc({ content, config, slug }: NativeRouteProps & { slug: string }) {
  const c = content;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="page-main">
        <div className="container legal-wrap">
          <article>
          <h1 className="page-title legal-title">{c.h1}</h1>
          <p className="lede legal-lede">{c.heroText}</p>
          <div className="legal-body">
            <SectionBlocks sections={c.sections} />
          </div>
          {c.faq?.length ? (
            <section id="faq" className="section">
              <h2 className="section-title">Frequently asked questions</h2>
              <FaqList faq={c.faq} />
            </section>
          ) : null}
          <p className="legal-back">
            <a className="legal-back-link" href={slug === "refund-policy" ? "/pricing/" : "/"}>Back to the caption tool</a>
          </p>
          </article>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
