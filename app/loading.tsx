import { WelcomeHero } from "@/components/WelcomeHero";
import rowStyles from "@/components/GenreRow.module.css";
import skeleton from "@/components/PageSkeleton.module.css";
import { GENRES } from "@/lib/genres";
import styles from "./page.module.css";

/**
 * Front page while TMDB answers. It is the real page minus the data: the same
 * hero (heading, genre links, button) and the first rows with their real
 * headings, so the switch to the finished page only fills in posters. The hero's
 * poster lanes fade in when they arrive (WelcomeHero.module.css).
 * (In Next.js, loading.tsx is also the Suspense boundary for the page.)
 */
export default function Loading() {
  return (
    // Same structure as app/page.tsx (hero + section directly in <main>), so the
    // page's own styles and transitions treat both alike. Only the short status
    // line is announced, not the whole hero.
    <>
      <WelcomeHero lanes={[]} pending />
      <section className={`page ${styles.section}`} aria-busy="true">
        {GENRES.slice(0, 2).map((genre) => (
          <div key={genre.slug} className={rowStyles.row}>
            <div className={rowStyles.header}>
              <p className={rowStyles.heading}>{genre.name}</p>
            </div>
            <div className={rowStyles.track}>
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className={rowStyles.item}>
                  <div className={skeleton.poster} />
                </div>
              ))}
            </div>
          </div>
        ))}
        <span className="visually-hidden" role="status">Henter film…</span>
      </section>
    </>
  );
}
