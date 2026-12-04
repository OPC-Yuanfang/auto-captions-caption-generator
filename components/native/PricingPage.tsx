import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CtaLink, RichText, SectionBlocks, FaqList } from "@/components/site/PageBlocks";
import type { PageSection } from "@/lib/content";
import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

export default function PricingPage({ content: c, config }: NativeRouteProps) {
  const plans = c.sections.find((s: PageSection) => s.id === "plans");
  const comparison = c.sections.find((s: PageSection) => s.id === "comparison");
  const rest = c.sections.filter(
    (s: PageSection) => s.id !== "plans" && s.id !== "comparison",
  );

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="wrap">
          <div className="page-head">
            <h1>{c.h1}</h1>
            <p className="hero-lede">{c.heroText}</p>
            <div className="cta-row">
              {c.ctas.map((cta, i) => (
                <CtaLink key={i} cta={cta} />
              ))}
            </div>
          </div>

          {plans && (
            <section className="section" id={plans.id} aria-labelledby={plans.id}>
              <h2 className="section-title">{plans.title}</h2>
              {plans.body && <p className="section-lede"><RichText text={plans.body} /></p>}
              <div className="plan-grid">
                {(plans.items ?? []).map((p, i) => (
                  <div className="plan-card" key={i}>
                    <p className="plan-name">{p.title}</p>
                    <p className="plan-terms"><RichText text={p.body} /></p>
                  </div>
                ))}
              </div>
              <div className="cta-row">
                {(plans.items ?? [])
                  .filter((p) => p.title.startsWith("Pro —"))
                  .map((p) => (
                    <span key={p.title} className="plan-soon">
                      {ui.proComingSoon}
                    </span>
                  ))}
              </div>
            </section>
          )}

          {comparison && comparison.table && (
            <section className="section" id={comparison.id} aria-labelledby={comparison.id}>
              <h2 className="section-title">{comparison.title}</h2>
              {comparison.body && (
                <p className="section-lede">
                  <RichText text={comparison.body} />
                </p>
              )}
              <div className="table-wrap table-scroll">
                <table className="compare-table">
                  <thead>
                    <tr>
                      {comparison.table.columns.map((col, i) => (
                        <th key={i} scope="col">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.table.rows.map((row, i) => (
                      <tr key={i}>
                        {row.cells.map((cell, j) =>
                          j === 0 ? (
                            <th key={j} scope="row">
                              {cell}
                            </th>
                          ) : (
                            <td key={j}>{cell}</td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {comparison.table?.lastCheckedAt && (
                <p className="section-lede">
                  Figures checked{" "}
                  <time dateTime={comparison.table.lastCheckedAt}>
                    {comparison.table.lastCheckedAt}
                  </time>
                  .
                </p>
              )}
            </section>
          )}

          <SectionBlocks sections={rest} />
          {c.faq && c.faq.length > 0 && <FaqList faq={c.faq} />}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
