import type { Metadata } from "next";
import { Big_Shoulders, Figtree } from "next/font/google";
import { BackToTop } from "@/components/BackToTop";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SmoothAnchors } from "@/components/SmoothAnchors";
import { IntroReel } from "@/components/IntroReel";
import { BRAND_ASSETS } from "@/lib/assets";
import { INTRO_BOOT_SCRIPT } from "@/lib/intro";
import { MOTION_BOOT_SCRIPT } from "@/lib/motion-setting";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Big Shoulders: tall, condensed display type that echoes old cinema signage.
// Next.js has no fallback-metrics for this font, so automatic fallback adjustment is turned off.
const display = Big_Shoulders({ variable: "--font-display", subsets: ["latin"], adjustFontFallback: false });
// Figtree: friendly, very readable body text.
const body = Figtree({ variable: "--font-body", subsets: ["latin"] });

const SITE_DESCRIPTION =
  "Filmguide med genrer, filmsider og din egen liste. Selvstændig code challenge-demo med data fra TMDB.";

export const metadata: Metadata = {
  // Lets pages give relative canonical links and share images.
  metadataBase: new URL(SITE_URL),
  title: { default: "WEXOTV – filmguide", template: "%s – WEXOTV" },
  description: SITE_DESCRIPTION,
  // See ALLOW_INDEXING in lib/site.ts: this demo is kept out of search engines.
  robots: { index: ALLOW_INDEXING, follow: ALLOW_INDEXING },
  // Defaults for link previews; movie, series and genre pages override them.
  openGraph: {
    siteName: "WEXOTV",
    locale: "da_DK",
    type: "website",
    title: "WEXOTV – filmguide",
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Light is the default theme, also without JavaScript; the boot script switches to dark
    // for visitors who chose it. suppressHydrationWarning: the boot scripts change <html>
    // attributes (theme, stop-motion, intro) before React loads.
    <html
      lang="da"
      className={`${display.variable} ${body.variable}`}
      data-theme="light"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        {/* Applies the footer's "Stop automatisk bevægelse" choice before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT_SCRIPT }} />
        {/* Decides before the first paint whether the opening reel plays (after the motion check above). */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      </head>
      <body>
        <IntroReel logoSrc={BRAND_ASSETS.wordmark} />
        <SiteHeader />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter />
        <BackToTop />
        <SmoothAnchors />
      </body>
    </html>
  );
}
