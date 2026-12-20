import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * The brand images are delivered separately by the designer. We check once,
 * when the server starts, whether each file is in /public, so the site builds
 * and works with plain text and a dark colour field until they arrive.
 */
function inPublic(file: string): string | null {
  return existsSync(path.join(process.cwd(), "public", file)) ? `/${file}` : null;
}

export const BRAND_ASSETS = {
  wordmark: inPublic("brand/wexotv-wordmark.png"),
  welcomeHero: inPublic("images/welcome-hero.webp"),
  welcomeHeroMobile: inPublic("images/welcome-hero-mobile.webp"),
};
