"use client";

import { useEffect, useRef, useState } from "react";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderInline } from "@/lib/inline";
import { track } from "@/lib/shipsite-events";
import type { NativeRouteProps } from "./registry";

type Cta = { label: string; href: string; primary?: boolean; action?: string; product?: string };
type TableRow = { cells: string[] };
type Sec = {
  id?: string;
  title?: string;
  body?: string;
  items?: { title: string; body: string }[];
  table?: { caption?: string; columns: string[]; rows: TableRow[] };
  faq?: Faq[];
};
type Faq = { question: string; answer: string };

type PlanCard = {
  tier: "free" | "pro" | "max";
  name: string;
  recommended?: boolean;
  bullets: string[];
  monthly?: {
    big: string;
    unit?: string;
    struck?: string;
    sub: string;
    button: string;
    product: string;
    note: string;
  };
  yearly?: {
    big: string;
    unit?: string;
    sub: string;
    button: string;
    product: string;
    note: string;
  };
  freeNote: string;
  freeHref: string;
};

const CARDS: PlanCard[] = [
  {
    tier: "free",
    name: "Free",
    bullets: [
      "Browser transcription and editing on your own device",
      "SRT, VTT and TXT download with no watermark",
      "Videos up to 20 minutes (500 MB)",
      "No account needed",
    ],
    freeNote: "The whole tool, no card, no sign-up.",
    freeHref: "/",
  },
  {
    tier: "pro",
    name: "Pro",
    recommended: true,
    bullets: [
      "Cloud transcription on a stronger, faster model",
      "120 audio minutes a month",
      "Videos up to 60 minutes",
      "Priority queue",
    ],
    monthly: {
      big: "$1",
      unit: "first month",
      struck: "$7/mo",
      sub: "then $7/mo · new customers only",
      button: "Get Pro — $1 first month, then $7/month",
      product: "pro",
      note: "New customers: $6 off the first month.",
    },
    yearly: {
      big: "$5.83",
      unit: "/mo",
      sub: "billed $70 yearly · save 17%",
      button: "Get Pro yearly — $5.83/mo, billed $70 a year",
      product: "pro-annual",
      note: "Save $14 a year against monthly billing.",
    },
    freeNote: "",
    freeHref: "",
  },
  {
    tier: "max",
    name: "Max",
    bullets: [
      "480 audio minutes a month",
      "Videos up to 3 hours",
      "Captions translated into 10+ languages",
      "Priority queue plus priority email support",
    ],
    monthly: {
      big: "$15",
      unit: "/mo",
      sub: "billed month to month · cancel anytime",
      button: "Get Max — $15/month, cancel anytime",
      product: "max",
      note: "No minimum term.",
    },
    yearly: {
      big: "$12.50",
      unit: "/mo",
      sub: "billed $150 yearly · save 17%",
      button: "Get Max yearly — $12.50/mo, billed $150 a year",
      product: "max-annual",
      note: "Save $30 a year against monthly billing.",
    },
    freeNote: "",
    freeHref: "",
  },
];

export default function PricingPage({ content, config }: NativeRouteProps) {
  const c = content as unknown as {
    h1?: string;
    heroText?: string;
    sections?: Sec[];
    faq?: Faq[];
    ctas?: Cta[];
  };
  const sections = c.sections ?? [];
  const plans = sections.find((s) => s.id === "plans");
  const comparison = sections.find((s) => s.id === "comparison");
  const faqSec = sections.find((s) => s.id === "faq");
  const freeVsPaid = sections.find((s) => s.id === "free-vs-paid");
  const costs = sections.find((s) => s.id === "what-it-costs");
  const faq = c.faq ?? [];
  const [yearly, setYearly] = useState(false);
  // The site's own trust proof beside the offer: the real count of results
  // finished in the last 7 days, read from the events sink (null = unknown,
  // the line then simply does not name a number — never a made-up one).
  const [results7d, setResults7d] = useState<number | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const busyTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (busyTimer.current !== null) window.clearTimeout(busyTimer.current);
    };
  }, []);

  function startCheckout(product: string) {
    track("cta_click", { plan: product });
    setBusyPlan(product);
    if (busyTimer.current !== null) window.clearTimeout(busyTimer.current);
    busyTimer.current = window.setTimeout(() => setBusyPlan(null), 8000);
  }

  useEffect(() => {
    track("price_view");
    let alive = true;
    fetch("/api/_site/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && typeof d.results7d === "number") setResults7d(d.results7d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="ss-hero ss-hero-pricing" aria-label={c.h1}>
          <h1>{c.h1}</h1>
          <p className="ss-hero-lead">{c.heroText}</p>
          <div className="ss-actions ss-hero-actions">
            <a className="ss-primary ss-primary-link" href="/">
              {c.ctas?.find((t) => !t.primary)?.label ?? "Use it free"}
            </a>
          </div>
        </section>

        {plans ? (
          <section className="ss-section" id={plans.id} aria-labelledby={`${plans.id}-title`}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id={`${plans.id}-title`}>{plans.title}</h2>
                <p className="ss-lead lead">{plans.body}</p>
              </div>
              <div className="ss-billing" role="group" aria-label="Billing period">
                <button
                  type="button"
                  className="ss-toggle"
                  aria-pressed={!yearly}
                  onClick={() => setYearly(false)}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className="ss-toggle"
                  aria-pressed={yearly}
                  onClick={() => setYearly(true)}
                >
                  Annual
                  <span className="ss-toggle-note">save 17%</span>
                </button>
              </div>
              <div className="ss-plan-grid" data-billing={yearly ? "year" : "month"}>
                {CARDS.map((card) => {
                  return (
                    <div
                      className={card.recommended ? "ss-plan-card ss-plan-rec" : "ss-plan-card"}
                      key={card.tier}
                      {...(card.tier !== "free"
                        ? { "data-shipsite-paywall": "", "data-shipsite-moment": "page", "data-shipsite-offer": card.tier }
                        : {})}
                    >
                      <div className="ss-plan-head">
                        <h3>{card.name}</h3>
                        {card.recommended ? <span className="ss-rec">Recommended</span> : null}
                      </div>
                      {card.tier === "free" ? (
                        <p className="ss-price">
                          <span className="ss-price-big">$0</span>
                          <span className="ss-price-sub">free forever</span>
                        </p>
                      ) : null}
                      {card.tier !== "free" && card.monthly ? (
                        <p className="ss-price" hidden={yearly}>
                          <span className="ss-price-big">{card.monthly.big}</span>
                          {card.monthly.unit ? <span className="ss-price-unit"> {card.monthly.unit}</span> : null}
                          {card.monthly.struck ? <s className="ss-price-struck">{card.monthly.struck}</s> : null}
                          <span className="ss-price-sub">{card.monthly.sub}</span>
                        </p>
                      ) : null}
                      {card.tier !== "free" && card.yearly ? (
                        <p className="ss-price" hidden={!yearly}>
                          <span className="ss-price-big">{card.yearly.big}</span>
                          {card.yearly.unit ? <span className="ss-price-unit"> {card.yearly.unit}</span> : null}
                          <span className="ss-price-sub">{card.yearly.sub}</span>
                        </p>
                      ) : null}
                      <ul className="ss-plan-list">
                        {card.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                      {card.tier === "free" ? (
                        <>
                          <a className="ss-quiet ss-plan-btn" href={card.freeHref}>
                            Use it free
                          </a>
                          <p className="ss-plan-note">{card.freeNote}</p>
                        </>
                      ) : (
                        <>
                          <p className="ss-plan-note" hidden={!(yearly === !!card.yearly)}>
                            {yearly ? card.yearly?.sub : card.monthly?.sub}
                          </p>
                          {(() => {
                            const period = yearly && card.yearly ? card.yearly : card.monthly;
                            return period ? (
                              <a
                                className="ss-primary ss-plan-btn"
                                href={"/api/pay/checkout?plan=" + period.product}
                                data-shipsite-cta="checkout"
                                aria-busy={busyPlan === period.product || undefined}
                                onClick={() => startCheckout(period.product)}
                              >
                                {period.button}
                              </a>
                            ) : null;
                          })()}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="ss-plan-note ss-plan-trust">
                {results7d !== null ? (
                  <>
                    Real results finished here in the last 7 days: <strong>{results7d}</strong>.{" "}
                  </>
                ) : null}
                Plans renew monthly or yearly and you can cancel anytime. Refunds follow our{" "}
                <a href="/refund-policy/">refund and cancellation policy</a>.
              </p>
            </div>
          </section>
        ) : null}

        {freeVsPaid ? (
          <section className="ss-section" id={freeVsPaid.id} aria-labelledby={`${freeVsPaid.id}-title`}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id={`${freeVsPaid.id}-title`}>{freeVsPaid.title}</h2>
                <p className="ss-lead lead">{renderInline(freeVsPaid.body ?? "", "fvp-body")}</p>
              </div>
              <div className="ss-cards" data-columns="2">
                {(freeVsPaid.items ?? []).map((item) => (
                  <div className="ss-card" key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{renderInline(item.body, `fvp-${item.title.slice(0, 16)}`)}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {comparison ? (
          <section className="ss-section" id={comparison.id} aria-labelledby={`${comparison.id}-title`}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id={`${comparison.id}-title`}>{comparison.title}</h2>
                <p className="ss-lead lead">{renderInline(comparison.body ?? "", "cmp-body")}</p>
              </div>
              <div className="ss-scroll">
                <table className="ss-plan-table">
                  {comparison.table?.caption ? <caption>{comparison.table.caption}</caption> : null}
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="ss-visually-hidden">Plan feature</span>
                      </th>
                      {(comparison.table?.columns ?? []).map((col, i) => (
                        <th scope="col" key={col} className={i === 1 ? "ss-rec-col" : undefined}>
                          {col}
                          {i === 1 ? <span className="ss-rec-inline">Recommended</span> : null}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(comparison.table?.rows ?? []).map((row) => (
                      <tr key={row.cells[0]}>
                        <th scope="row">{row.cells[0]}</th>
                        {row.cells.slice(1).map((cell, i) => (
                          <td key={i} className={i === 1 ? "ss-rec-col" : undefined}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}

        {costs ? (
          <section className="ss-section" id={costs.id} aria-labelledby={`${costs.id}-title`}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id={`${costs.id}-title`}>{costs.title}</h2>
                <p className="ss-lead lead">{renderInline(costs.body ?? "", "costs-body")}</p>
              </div>
              <div className="ss-cards" data-columns="3">
                {(costs.items ?? []).map((item, i) => (
                  <div className="ss-card" key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{renderInline(item.body, `costs-${i}`)}</span>
                  </div>
                ))}
              </div>
              {costs.faq?.length ? (
                <div className="ss-faq">
                  {costs.faq.map((f, i) => (
                    <details className="ss-faq-item" key={f.question} open={i === 0}>
                      <summary>{f.question}</summary>
                      <p className="ss-body">{renderInline(f.answer, `costs-faq-${i}`)}</p>
                    </details>
                  ))}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {faqSec && faq.length ? (
          <section className="ss-section" id={faqSec.id} aria-labelledby={`${faqSec.id}-title`}>
            <div className="ss-container">
              <div className="ss-head">
                <h2 id={`${faqSec.id}-title`}>{faqSec.title}</h2>
                <p className="ss-lead lead">{faqSec.body}</p>
              </div>
              <div className="ss-faq">
                {faq.map((f, i) => (
                  <details className="ss-faq-item" key={f.question} open={i === 0}>
                    <summary>{f.question}</summary>
                    <p className="ss-body">{renderInline(f.answer, `pfaq-${i}`)}</p>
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
