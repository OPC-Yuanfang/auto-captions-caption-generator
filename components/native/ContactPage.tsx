"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";
import { renderInline } from "../../lib/inline";
import type { NativeRouteProps } from "./registry";

const ui = uiStringsFor("en");

type ContactCta = { label: string; href: string; primary?: boolean };
type ContactItem = { title: string; body: string };
type ContactSection = { id: string; title: string; body: string; items?: ContactItem[] };
type ContactContent = {
  h1: string;
  heroText: string;
  ctas?: ContactCta[];
  sections: ContactSection[];
  schema?: Record<string, unknown>;
};

/**
 * The contact page's anchor is the form itself: it sits where the eye lands,
 * right under the headline, and posts to the site's own Worker, which stores
 * the message in the site's D1 database. The sections below answer what to
 * write about, in the approved order.
 */
export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const c = content as unknown as ContactContent;
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = (form.elements.namedItem("email") as HTMLInputElement | null)?.value ?? "";
    const message = (form.elements.namedItem("message") as HTMLTextAreaElement | null)?.value ?? "";
    setBusy(true);
    setStatus(ui.contactSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, message }),
      });
      const out = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (res.ok && out?.ok) {
        setStatus(ui.contactStored);
        form.reset();
      } else {
        setStatus(ui.contactSendFailed);
      }
    } catch {
      setStatus(ui.contactSendFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader path={route.path} nav={config.nav} brandLogo={config.brandLogo} />
      <main id="main">
        <header className="ss-hero ss-doc-hero">
          <h1>{c.h1}</h1>
          <p className="ss-hero-lead">{renderInline(c.heroText, "ch")}</p>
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

        <article className="ss-doc ss-doc-contact">
          <form className="ss-form" data-shipsite-contact onSubmit={onSubmit} aria-labelledby="contact-form-title">
            <h2 id="contact-form-title">{ui.contactFormTitle}</h2>
            <div className="ss-form-field">
              <label htmlFor="contact-email">{ui.contactEmailLabel}</label>
              <input id="contact-email" name="email" type="email" required autoComplete="email" />
            </div>
            <div className="ss-form-field">
              <label htmlFor="contact-message">{ui.contactMessageLabel}</label>
              <textarea id="contact-message" name="message" rows={7} required />
            </div>
            <button className="ss-primary ss-form-send" type="submit" disabled={busy} aria-busy={busy}>
              {busy ? ui.contactSending : ui.contactSendLabel}
            </button>
            <p className="ss-form-status" data-shipsite-status role="status" aria-live="polite">
              {status}
            </p>
          </form>

          {c.sections.map((s) => (
            <section className="ss-doc-sec" id={s.id} key={s.id} aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}>{s.title}</h2>
              <p>{renderInline(s.body, s.id)}</p>
              {s.items?.length ? (
                <div className="ss-cards2">
                  {s.items.map((item) => (
                    <div className="ss-card" key={item.title}>
                      <strong>{item.title}</strong>
                      <span>{renderInline(item.body, `${s.id}-${item.title.slice(0, 16)}`)}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          ))}
        </article>
      </main>
      <SiteFooter groups={config.footerGroups} />
    </>
  );
}
