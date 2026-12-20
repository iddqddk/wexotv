import { Suspense } from "react";
import { HeaderScrollWatcher } from "./HeaderScrollWatcher";
import { HeaderSearch } from "./HeaderSearch";
import { HomeLogo } from "./HomeLogo";
import { ThemeButton } from "./ThemeButton";
import { Wordmark } from "./Wordmark";
import { HeaderNav, HeaderNavLinks } from "./HeaderNav";
import styles from "./SiteHeader.module.css";

/**
 * The header on every page: a skip link for keyboard users, the logo, the menu
 * (Film, Serier, Genrer, Min liste), search and the theme switch. The menu is
 * wrapped in Suspense because it reads the current address to mark where you are;
 * until then the same links show without that mark.
 */
export function SiteHeader() {
  return (
    <header className={styles.header}>
      <a href="#main" className={styles.skipLink}>
        Spring til indhold
      </a>
      <div className={styles.inner}>
        <HomeLogo>
          <Wordmark />
        </HomeLogo>
        <Suspense fallback={<HeaderNavLinks />}>
          <HeaderNav />
        </Suspense>
        <HeaderSearch />
        <ThemeButton />
      </div>
      <HeaderScrollWatcher />
    </header>
  );
}
