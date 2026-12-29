import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import HowToAddCaptionsPage from "./HowToAddCaptionsPage";
import AddSubtitlesToYoutubeVideoPage from "./AddSubtitlesToYoutubeVideoPage";
import BurnedInSubtitlesPage from "./BurnedInSubtitlesPage";
import CapCutAutoCaptionsPage from "./CapCutAutoCaptionsPage";
import SrtFileGeneratorPage from "./SrtFileGeneratorPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPolicyPage from "./RefundPolicyPage";
import RefundPage from "./RefundPage";
import TermsPage from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/how-to-add-captions-to-a-video/": HowToAddCaptionsPage,
  "/add-subtitles-to-youtube-video/": AddSubtitlesToYoutubeVideoPage,
  "/burned-in-subtitles/": BurnedInSubtitlesPage,
  "/capcut-auto-captions/": CapCutAutoCaptionsPage,
  "/srt-file-generator/": SrtFileGeneratorPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund-policy/": RefundPolicyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};

