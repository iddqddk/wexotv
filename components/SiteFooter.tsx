import Link from "next/link";
import { MotionSwitch } from "./MotionSwitch";
import { ThemeButton } from "./ThemeButton";
import { Wordmark } from "./Wordmark";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`page ${styles.inner}`}>
        <div>
          <Link href="/" aria-label="WEXOTV – forside" className={styles.logo}>
            <Wordmark />
          </Link>
          <p>En selvstændig filmguide lavet som demo til WEXO.</p>
        </div>
        <nav aria-label="Sidefod" className={styles.links}>
          {/* A full page load on purpose: the boot script in <head> decides to play the reel,
              which a client-side <Link> navigation would skip. Desktop only, like the reel. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/?intro" className={styles.introLink}>Start intro</a>
          <Link href="/#genrer">Film</Link>
          <Link href="/my-list">Min liste</Link>
        </nav>
        <ThemeButton />
        <MotionSwitch />
        {/* TMDB's required attribution stays visible here, even without a menu link to it. */}
        <section className={styles.credits} aria-label="Kreditering">
          <a
            href="https://www.themoviedb.org"
            className={styles.tmdbLink}
            aria-label="The Movie Database (TMDB)"
          >
            {/* TMDB's approved "alt short (blue)" logo, unmodified, from themoviedb.org/about/logos-attribution */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/tmdb-logo.svg" alt="" width={137} height={18} />
          </a>
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        </section>
      </div>
    </footer>
  );
}
