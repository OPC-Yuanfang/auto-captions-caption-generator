"use client";

import { useEffect, useState } from "react";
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
};
type Faq = { question: string; answer: string };

const checkoutHref = (plan: string) => `/api/pay/checkout?plan=${plan}`;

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
      button: "Get Pro — $1 first month",
      product: "pro",
      note: "New customers: $6 off the first month.",
    },
    yearly: {
      big: "$5.83",
      unit: "/mo",
      sub: "billed $70 yearly · save 17%",
      button: "Get Pro yearly",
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
      button: "Get Max",
      product: "max",
      note: "No minimum term.",
    },
    yearly: {
      big: "$12.50",
      unit: "/mo",
      sub: "billed $150 yearly · save 17%",
      button: "Get Max yearly",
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
  const faq = c.faq ?? [];
  const [yearly, setYearly] = useState(false);
  const entry = c.ctas?.find((t) => t.primary && t.product === "pro");

  useEffect(() => {
    track("price_view");
  }, []);

  return (
    <>
      <SiteHeader path="/pricing/" nav={config?.nav} brandLogo={config?.brandLogo} />
      <main id="main">
        <section className="ss-hero ss-hero-pricing" aria-label={c.h1}>
          <h1>{c.h1}</h1>
          <p className="ss-hero-lead">{c.heroText}</p>
          <div className="ss-actions ss-hero-actions">
            <a className="ss-primary ss-primary-link" href={checkoutHref("pro")}>
              {entry?.label ?? "Get Pro — $1 first month"}
            </a>
            <a className="ss-quiet" href="/">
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
                  const pick = yearly ? card.yearly : card.monthly;
                  return (
                    <div
                      className={card.recommended ? "ss-plan-card ss-plan-rec" : "ss-plan-card"}
                      key={card.tier}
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
                      ) : pick ? (
                        <>
                          <a
                            className="ss-primary ss-plan-btn"
                            href={checkoutHref(pick.product)}
                            data-shipsite-checkout
                            data-product={pick.product}
                          >
                            {pick.button}
                          </a>
                          <p className="ss-plan-note" hidden={yearly !== (pick === card.yearly)}>
                            {pick.note}
                          </p>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {comparison ? (
          <section className="ss-section ss-band" id={comparison.id} aria-labelledby={`${comparison.id}-title`}>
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
      <SiteFooter groups={config?.footerGroups} />
    </>
  );
}
