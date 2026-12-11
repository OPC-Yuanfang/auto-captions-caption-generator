import Link from "next/link";

import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderInline } from "../../lib/inline";
import type { NativeRouteProps } from "./registry";

type LegalCta = { label: string; href: string; primary?: boolean };
type LegalSection = { id: string; title: string; body: string };
type LegalContent = {
  h1: string;
  heroText: string;
  ctas?: LegalCta[];
  sections: LegalSection[];
  schema?: Record<string, unknown>;
};

/**
 * The five legal documents (privacy, terms, refund policy, refund, cookies)
 * share one drawn composition — they are one document design, applied per
 * page: the document hero (its title and its one-paragraph statement), then
 * every section in the approved order as one readable column, then the
 * footer. Each route keeps its own page component; none of them invents a
 * section the copy does not carry.
 */
export default function LegalDoc({ route, content, config }: NativeRouteProps) {
  const c = content as unknown as LegalContent;
  return (
    <>
      <SiteHeader path={route.path} nav={config.nav} brandLogo={config.brandLogo} />
      <main id="main">
        <header className="ss-hero ss-doc-hero">
          <h1>{c.h1}</h1>
          <p className="ss-hero-lead">{renderInline(c.heroText, "dh")}</p>
          {c.ctas?.length ? (
            <div className="ss-hero-actions">
              {c.ctas.map((cta) => (
                <Link
                  key={cta.href + cta.label}
                  href={cta.href}
                  className={cta.primary ? "ss-primary ss-primary-link" : "ss-quiet"}
                >
                  {cta.label}
                </Link>
              ))}
            </div>
          ) : null}
        </header>
        <article className="ss-doc">
          {c.sections.map((s) => (
            <section className="ss-doc-sec" id={s.id} key={s.id} aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}>{s.title}</h2>
              <p>{renderInline(s.body, s.id)}</p>
            </section>
          ))}
        </article>
      </main>
      <SiteFooter groups={config.footerGroups} />
    </>
  );
}
