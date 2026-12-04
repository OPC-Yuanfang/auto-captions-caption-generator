"use client";

import { useState } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SectionBlocks, FaqList } from "@/components/site/PageBlocks";
import type { NativeRouteProps } from "./registry";

export default function ContactPage({ content: c, config }: NativeRouteProps) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setStatus("Sending…");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
        name: new FormData(form).get("name"),
        email: new FormData(form).get("email"),
        message: new FormData(form).get("message"),
      }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus(
        res.ok
          ? "Message stored — we reply to the address you gave."
          : `Could not store your message${data.error ? `: ${data.error}` : ` (error ${res.status})`}. Please try again.`,
      );
      if (res.ok) form.reset();
    } catch {
      setStatus("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="wrap">
          <div className="page-head">
            <h1>{c.h1}</h1>
            <p className="hero-lede">{c.heroText}</p>
          </div>
          <div className="contact-grid">
            <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
              <label className="tool-section" htmlFor="contact-name">
                Your name (optional)
                <input
                  id="contact-name"
                  className="tool-select"
                  type="text"
                  name="name"
                  autoComplete="name"
                />
              </label>
              <label className="tool-section" htmlFor="contact-email">
                Your email (for the reply)
                <input
                  id="contact-email"
                  className="tool-select"
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                />
              </label>
              <label className="tool-section" htmlFor="contact-message">
                Your message
                <textarea
                  id="contact-message"
                  className="tool-select"
                  name="message"
                  rows={7}
                  required
                />
              </label>
              <button className="primary-btn" type="submit" disabled={busy} aria-busy={busy}>
                Send message
              </button>
              <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
                {status}
              </p>
            </form>
            <aside className="contact-aside">
              <SectionBlocks sections={c.sections} />
            </aside>
          </div>
          {c.faq && c.faq.length > 0 && <FaqList faq={c.faq} />}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
