"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Header, Footer } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";

const ui = uiStringsFor("en");

type NavLink = { label: string; href: string };
type LinkGroup = { title: string; links: NavLink[] };

/** The site's caption-frame mark: a subtitle card with its own yellow bar. */
function BrandMark() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" className="ss-brand-mark">
      <rect x="1" y="3" width="20" height="16" rx="4" fill="var(--accent)" />
      <rect x="6" y="8" width="6" height="2.6" rx="1.3" fill="var(--on-accent)" />
      <rect x="14" y="8" width="3" height="2.6" rx="1.3" fill="var(--on-accent)" opacity="0.72" />
      <rect x="6" y="13" width="10" height="2.6" rx="1.3" fill="var(--on-accent)" opacity="0.45" />
    </svg>
  );
}

export function SiteHeader({
  path,
  nav,
  brandLogo,
}: {
  path: string;
  nav?: NavLink[];
  brandLogo?: string | null;
}) {
  const links: ReactNode[] = (nav?.length
    ? nav
    : [
        { label: ui.navHome, href: "/" },
        { label: ui.navPricing, href: "/pricing/" },
      ]
  ).map((l) => (
    <Link key={l.href} className="ss-header-link" href={l.href} aria-current={path === l.href ? "page" : undefined}>
      {l.label}
    </Link>
  ));
  return (
    <>
      <a className="ss-skip" href="#main">
        {ui.skipToContent}
      </a>
      <Header
      brand={
        <Link href="/" className="ss-brand">
          {brandLogo ? (
            <img src={brandLogo} alt="" width={22} height={22} className="ss-brand-mark" />
          ) : (
            <BrandMark />
          )}
          <span className="ss-brand-word">{ui.brandWordmark}</span>
        </Link>
      }
      links={links}
        menuLabel={ui.menuLabel}
      />
    </>
  );
}

export function SiteFooter({ groups }: { groups?: LinkGroup[] }) {
  const cols: LinkGroup[] = groups?.length
    ? groups
    : [
        {
          title: ui.footerProduct,
          links: [
            { label: ui.navHome, href: "/" },
            { label: ui.navPricing, href: "/pricing/" },
          ],
        },
        {
          title: ui.footerSupport,
          links: [
            { label: ui.navContact, href: "/contact/" },
            { label: ui.footerRefund, href: "/refund/" },
          ],
        },
        {
          title: ui.footerLegal,
          links: [
            { label: ui.footerPrivacy, href: "/privacy/" },
            { label: ui.footerTerms, href: "/terms/" },
            { label: ui.footerRefundPolicy, href: "/refund-policy/" },
            { label: ui.footerCookies, href: "/cookies/" },
          ],
        },
      ];
  const link = (href: string, label: string) => (
    <Link className="ss-footer-link" href={href}>
      {label}
    </Link>
  );
  return (
    <Footer
      smallprint={
        <>
          <p>{ui.footerNote}</p>
          <p>
            © {new Date().getFullYear()} Auto Captions Caption Generator ·{" "}
            <a className="ss-footer-link" href="https://shipsite.ai/" rel="noopener nofollow">
              {ui.poweredBy}
            </a>
          </p>
        </>
      }
    >
      {cols.map((col) => (
        <div className="ss-footer-col" key={col.title}>
          <h2 className="ss-footer-head">{col.title}</h2>
          {col.links.map((l) => link(l.href, l.label))}
        </div>
      ))}
    </Footer>
  );
}
