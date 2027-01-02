import type { MetadataRoute } from "next";
import { absoluteSiteUrl, localePublicPath, normalizeRoutePath, siteConfig } from "../lib/site-config";

export const dynamic = "force-static";

// Ground-truth lastmod for pages whose recorded last content change is newer
// than the route config carries: "/" per content/home.json's dateModified,
// and the three pages rewritten and expanded in the late-December pass
// (growth turn 2027-01-02). Keys are normalizeRoutePath spellings; every
// other live page keeps its own route.lastModified, which is still its true
// last content date.
const lastModifiedOverrides: Record<string, string> = {
  "/": "2026-12-28",
  "/pricing": "2027-01-02",
  "/burned-in-subtitles": "2027-01-02",
  "/add-subtitles-to-youtube-video": "2027-01-02",
};

export default function sitemap(): MetadataRoute.Sitemap {
  const primary: MetadataRoute.Sitemap = siteConfig.routes.filter((route) => route.index !== false).map((route) => {
    const lastModified = lastModifiedOverrides[normalizeRoutePath(route.path)] ?? route.lastModified;
    return {
      url: absoluteSiteUrl(route.path === "/" ? "/" : route.path),
      // The page's own last content change (written when its words are), never the build time.
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: route.path === "/" ? "weekly" : "monthly",
      priority: route.path === "/" ? 1 : 0.7,
    };
  });
  // Locale pages ship in the same sitemap under their public /{code}/ paths;
  // a site without locales contributes nothing here.
  const locales: MetadataRoute.Sitemap = (siteConfig.locales ?? []).flatMap((locale) =>
    locale.routes.filter((route) => route.index !== false).map((route) => ({
      url: absoluteSiteUrl(localePublicPath(locale.code, route.path)),
      ...(route.lastModified ? { lastModified: route.lastModified } : {}),
      changeFrequency: normalizeRoutePath(route.path) === "/" ? "weekly" as const : "monthly" as const,
      priority: normalizeRoutePath(route.path) === "/" ? 0.8 : 0.6,
    })));
  return [...primary, ...locales];
}
