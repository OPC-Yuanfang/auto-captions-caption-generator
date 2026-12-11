// The selling funnel's runtime (the site's own copy of what the platform's builder emits as
// lib/shipsite-funnel.js; the .d.ts in this folder is the contract). It reports paywall_shown and
// cta_click from the data-shipsite-paywall / data-shipsite-cta marks the standard cards
// (components/Paywall.tsx) lay down:
//   - a card's marks: data-shipsite-paywall, data-shipsite-moment, data-shipsite-offer and, when
//     given, data-shipsite-variant (or the split test's data-experiment + data-variant);
//   - its button's marks: data-shipsite-cta with the same tags, data-shipsite-checkout and
//     data-product.
// paywall_shown fires when a marked card is in the page and visible (cards mount during a run, so
// a MutationObserver keeps watching; a card is reported once). cta_click fires on a press of a
// marked control. The first install on a page wins.
type Props = Record<string, string | number | boolean>;

const TAG = /^[a-z0-9][a-z0-9_.-]{0,39}$/i;

const win = (): any => (typeof window === "undefined" ? null : window);
const tag = (value: string | null | undefined): string | undefined =>
  value && TAG.test(value) ? value : undefined;

/** The funnel's tags one marked element carries. */
function marks(el: Element): Props {
  const props: Props = {};
  const moment = tag(el.getAttribute("data-shipsite-moment"));
  const offer = tag(el.getAttribute("data-shipsite-offer"));
  const variant = tag(el.getAttribute("data-shipsite-variant") || el.getAttribute("data-variant"));
  const experiment = tag(el.getAttribute("data-experiment"));
  if (moment) props.moment = moment;
  if (offer) props.offer = offer;
  if (variant) props.variant = variant;
  if (experiment) props.experiment = experiment;
  return props;
}

/** In the page and on screen (a card the page holds back — a sheet not yet opened — has not been shown). */
function shown(el: Element): boolean {
  try {
    if (el.getClientRects().length === 0) return false;
    const style = window.getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  } catch {
    return false;
  }
}

export function installShipsiteFunnel(report: (name: string, props: Props) => void): unknown {
  const w = win();
  if (!w || w.__shipsiteFunnel) return w ? w.__shipsiteFunnel : null;
  const api = { installed: true };
  w.__shipsiteFunnel = api;

  const reported = new WeakSet<Element>();
  const show = (el: Element) => {
    if (reported.has(el) || !shown(el)) return;
    reported.add(el);
    report("paywall_shown", marks(el));
  };
  const scan = (root: Element) => {
    if (root.matches?.("[data-shipsite-paywall]")) show(root);
    root.querySelectorAll?.("[data-shipsite-paywall]").forEach(show);
  };

  scan(w.document.documentElement);
  try {
    new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === "childList") change.addedNodes.forEach((node) => {
          if (node instanceof Element) scan(node);
        });
        if (change.type === "attributes" && change.target instanceof Element &&
            change.target.matches("[data-shipsite-paywall]")) show(change.target);
      }
    }).observe(w.document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-shipsite-paywall", "style", "class"] });
  } catch { /* the page keeps working */ }

  w.document.addEventListener("click", (event: Event) => {
    const target = event.target as Element | null;
    const cta = target?.closest?.("[data-shipsite-cta]");
    if (!cta) return;
    const props = marks(cta);
    const product = tag(cta.getAttribute("data-product"));
    if (product) props.product = product;
    if (cta.getAttribute("data-shipsite-checkout") !== null) props.checkout = true;
    report("cta_click", props);
  }, true);

  return api;
}
