/**
 * Site-wide settings with no imports, so next.config.ts can read them too.
 */

/** Public address. Canonical links and share images are built from it. */
export const SITE_URL = "https://wexotv.oscardollas.dk";

/**
 * Demo: search engines must not list the site. Every response says
 * `noindex, nofollow` (meta tag via app/layout.tsx, `X-Robots-Tag` header via
 * next.config.ts). Set to true to let the site be indexed; the per-page SEO
 * metadata in lib/seo.ts is ready for it.
 * No robots.txt block on purpose: a crawler has to load a page to read noindex.
 */
export const ALLOW_INDEXING = false;
