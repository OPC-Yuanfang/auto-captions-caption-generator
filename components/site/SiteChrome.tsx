"use client";

import { useId, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { track, installShipsiteFunnel } from "@/lib/events";

// The site's shared header and footer. Every page renders SiteHeader and
// SiteFooter; all words come from the site config (nav, footerGroups,
// footerNote) or lib/ui-strings.ts.

export type ChromeConfig = {
  brandName: string;
  brandLogo?: string | null;
  nav: { label: string; href: string }[];
  footerNote?: string | null;
  footerGroups?: { title: string; links: { label: string; href: string }[] }[];
};

const BrandMark = () => (
  <span className="brand-mark" aria-hidden="true">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <rect x="6" y="12" width="12" height="3.5" rx="1.75" fill="currentColor" stroke="none" />
    </svg>
  </span>
);

export function SiteHeader({ config, currentPath }: { config: ChromeConfig; currentPath?: string }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  // aria-current comes from the router so no page has to pass its own path;
  // `currentPath` stays as an override for tests and static renders.
  const pathname = usePathname();
  const path = currentPath ?? pathname ?? "/";
  useEffect(() => {
    installShipsiteFunnel(track);
    track("page_view", { entrance: true });
  }, []);
  const isActive = (href: string) =>
    href === "/" ? path === "/" : path === href || path.startsWith(href.endsWith("/") ? href : href + "/");

  return (
    <>
    <a href="#main" className="skip-link">Skip to content</a>
    <header className="site-header">
      <div className="wrap header-inner">
        <a className="brand" href="/" aria-label={config.brandName}>
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={20} height={20} />
          ) : (
            <BrandMark />
          )}
          <span>Auto Captions Caption Generator</span>
        </a>
        <nav className="header-nav" aria-label="Main">
          {config.nav.map((item) => (
            <a
              key={item.href}
              className="header-link"
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
          <a className="header-link" href="/contact/" aria-current={isActive("/contact/") ? "page" : undefined}>Contact</a>
        </nav>
        <button
          type="button"
          className="header-menu-btn"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          )}
        </button>
      </div>
      <nav id={menuId} className={`mobile-menu${open ? " is-open" : ""}`} aria-label="Mobile">
        {[...config.nav, { label: "Contact", href: "/contact/" }].map((item) => (
          <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
            {item.label}
          </a>
        ))}
      </nav>
    </header>
    </>
  );
}

export function SiteFooter({ config }: { config: ChromeConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="footer-brand">
          <a className="brand" href="/">
            {config.brandLogo ? (
              <img className="brand-logo" src={config.brandLogo} alt="" width={20} height={20} />
            ) : (
              <BrandMark />
            )}
            <span>Auto Captions Caption Generator</span>
          </a>
          <p>Free in-browser captions: no sign-up, no watermark, real SRT, VTT and TXT files.</p>
          <p className="footer-credit">
            Made with <a href="https://shipsite.ai" rel="noopener">ShipSite.ai</a>
          </p>
        </div>
        {groups.map((group) => (
          <div className="footer-group" key={group.title}>
            <h3>{group.title}</h3>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {config.footerNote ? (
        <div className="wrap footer-note">
          <span>{config.footerNote}</span>
        </div>
      ) : null}
    </footer>
  );
}
