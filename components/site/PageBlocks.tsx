import Link from "next/link";
import type { ReactNode } from "react";
import type { PageCta, PageSection } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

// Render a body string that may carry `[label](https://…)` links as real
// anchors — approved copy keeps its markdown, the page never leaks it raw.
export function RichText({ text }: { text: string }) {
  const parts = text.split(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]*)\)/g);
  if (parts.length === 1) return <>{text}</>;
  const out: ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i]) out.push(parts[i]);
    if (parts[i + 1] && parts[i + 2]) {
      const external = parts[i + 2].startsWith("http");
      out.push(
        <a
          key={i}
          href={parts[i + 2]}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {parts[i + 1]}
        </a>,
      );
    }
  }
  return <>{out}</>;
}

// Shared block renderers for the composed inner pages: CTAs, a section with
// items or a table, and the FAQ list. Every page maps its approved copy's
// sections in order — never by id.

export function CtaLink({ cta, className }: { cta: PageCta; className?: string }) {
  if (cta.action === "coming-soon" || (cta.action === "checkout" && cta.product)) {
    return (
      <span className={className ?? "plan-soon"} role="status">
        {ui.ctaComingSoon}
      </span>
    );
  }
  const cls = className ?? (cta.primary ? "button button-primary" : "button button-secondary");
  return (
    <a href={cta.href} className={cls}>
      {cta.label}
    </a>
  );
}

export function SectionBlocks({ sections }: { sections: PageSection[] }) {
  return (
    <>
      {sections.map((s) => (
        <section className="page-section" key={s.id} id={s.id}>
          <h2>{s.title}</h2>
          {s.body ? <p className="section-body"><RichText text={s.body} /></p> : null}
          {s.items ? (
            <ul className="point-list">
              {s.items.map((it) => (
                <li key={it.title}>
                  <h3>{it.title}</h3>
                  <p><RichText text={it.body} /></p>
                </li>
              ))}
            </ul>
          ) : null}
          {s.table ? (
            <figure className="table-wrap">
              <table>
                {s.table.caption ? <caption>{s.table.caption}</caption> : null}
                <thead>
                  <tr>
                    {s.table.columns.map((col) => (
                      <th scope="col" key={col}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.rows.map((row, i) => (
                    <tr key={i}>
                      {row.cells.map((cell, j) =>
                        j === 0 ? <th scope="row" key={j}>{cell}</th> : <td key={j}>{cell}</td>,
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {s.table.lastCheckedAt ? (
                <figcaption className="table-note">
                  Checked <time dateTime={s.table.lastCheckedAt}>{s.table.lastCheckedAt}</time>.
                </figcaption>
              ) : null}
            </figure>
          ) : null}
          {s.steps ? (
            <ol className="step-list">
              {s.steps.map((st) => (
                <li key={st.title}>
                  <h3>{st.title}</h3>
                  <p><RichText text={st.body} /></p>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ))}
    </>
  );
}

export function FaqList({ faq }: { faq: { question: string; answer: string }[] }) {
  return (
    <section className="page-section" id="faq">
      <h2>Questions people ask</h2>
      <dl className="faq-list">
        {faq.map((f) => (
          <div className="faq-item" key={f.question}>
            <dt>{f.question}</dt>
            <dd><RichText text={f.answer} /></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export { Link };
