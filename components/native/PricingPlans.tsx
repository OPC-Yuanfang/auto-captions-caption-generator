"use client";

import { useState } from "react";
import { RichText } from "@/components/site/PageBlocks";
import type { PageSection } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

// The plans region: a working monthly/annual billing toggle (default monthly,
// per the pricing contract) with the cards' prices shown through it. Annual
// renders Pro at its monthly equivalent with a note for the amount actually
// billed per year; Free carries no billing period and stays $0.
export default function PricingPlans({ plans }: { plans: PageSection }) {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const labels = plans.billingLabels ?? { monthly: "Monthly", annual: "Annual" };

  return (
    <>
      <div className="billing-toggle" role="group" aria-label="Billing period">
        <button
          type="button"
          className={billing === "monthly" ? "is-active" : undefined}
          aria-pressed={billing === "monthly"}
          onClick={() => setBilling("monthly")}
        >
          {labels.monthly}
        </button>
        <button
          type="button"
          className={billing === "annual" ? "is-active" : undefined}
          aria-pressed={billing === "annual"}
          onClick={() => setBilling("annual")}
        >
          {labels.annual}
        </button>
      </div>
      <div className="plan-grid">
        {(plans.items ?? []).map((p, i) => {
          const option = p.billing
            ? p.billing[billing]
            : { price: p.price ?? "", per: p.per, note: undefined };
          return (
            <div key={i} className={p.recommended ? "plan-card is-recommended" : "plan-card"}>
              {p.recommended ? <span className="plan-badge">{ui.planRecommended}</span> : null}
              <p className="plan-name">{p.title}</p>
              <p className="plan-price">
                {option.price}
                {option.per ? <small> {option.per}</small> : null}
              </p>
              {option.note ? <p className="plan-note">{option.note}</p> : null}
              <p className="plan-terms">
                <RichText text={p.body} />
              </p>
              {p.cta?.action === "coming-soon" ? (
                <span className="plan-soon" role="status">
                  {ui.proComingSoon}
                </span>
              ) : p.cta ? (
                <a className="plan-cta" href={p.cta.href}>
                  {p.cta.label}
                </a>
              ) : null}
            </div>
          );
        })}
      </div>
    </>
  );
}
