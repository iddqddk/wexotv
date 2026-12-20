import Link from "next/link";
import { BRAND_ASSETS } from "@/lib/assets";
import { GENRES } from "@/lib/genres";
import { tmdbImageUrl } from "@/lib/images";
import { Fragment, type CSSProperties } from "react";
import { HeroLaneWatcher } from "./HeroLaneWatcher";
import styles from "./WelcomeHero.module.css";

type Props = {
  /** Poster paths per lane, from lib/hero-posters.ts. Empty = show the collage instead. */
  lanes: string[][];
  /** Loading state (app/loading.tsx): the same hero without any posters yet. */
  pending?: boolean;
};

/**
 * Top of the front page. Real TMDB posters drift past in separate lanes
 * behind a fixed dark shade, while the heading, genre links and button stay
 * still and readable. The posters are decoration only: the same films are
 * clickable in the genre rows right below, and moving targets are hard to hit.
 *
 * The heading and links are plain server HTML, so nothing waits for the
 * animation. If TMDB gave us too few posters, the welcome collage is shown.
 * The footer switch "Stop automatisk bevægelse" holds the lanes still.
 *
 * After the opening reel (IntroReel), or the fade in from white on phones and tablets,
 * the words, genres and button rise in one after another. Without either, nothing
 * here waits or moves.
 */
const HEADING = "Hvad skal vi se i aften?";

/**
 * Every layout but the phone one in WelcomeHero.module.css, which is
 * "(max-width: 699px), (pointer: coarse) and (max-height: 500px)".
 */
const WIDE_LAYOUT =
  "(min-width: 700px) and (min-height: 501px), (min-width: 700px) and (pointer: fine), (min-width: 700px) and (pointer: none)";
/** A transparent 1 × 1 GIF: costs no request. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Delay for the entrance after the opening reel (see .enter in the CSS). */
const delay = (ms: number) => ({ "--enter-delay": `${ms}ms` }) as CSSProperties;

export function WelcomeHero({ lanes, pending = false }: Props) {
  const { welcomeHero, welcomeHeroMobile } = BRAND_ASSETS;
  const moving = lanes.length > 0;
  const collage = !moving && !pending && welcomeHero;

  return (
    <section className={styles.hero} aria-labelledby="welcome-heading">
      {moving ? (
        <div className={styles.lanes} aria-hidden="true" data-hero-lanes>
          {lanes.map((lane, index) => (
            <div key={index} className={styles.lane}>
              {/* The list three times in a row: the loop moves one copy and jumps back without
                  a seam, and the two copies still in view always reach past a wide screen's edge. */}
              {[...lane, ...lane, ...lane].map((path, i) => {
                const src = tmdbImageUrl(path, "w185")!;
                const poster = (fallback: string) => (
                  // eslint-disable-next-line @next/next/no-img-element -- TMDB serves the size already (see next.config.ts)
                  <img
                    src={fallback}
                    alt=""
                    width={185}
                    height={278}
                    decoding="async"
                    // Visible from the start, so no lazy loading. The copies reuse the same URLs.
                    fetchPriority="low"
                    className={styles.poster}
                  />
                );
                // Phones show only the first two lanes. The others get the real poster only
                // through a <source> for wider screens; on a phone the <img> keeps its blank
                // 1-pixel src, so phones never download posters they hide.
                return index < 2 ? (
                  <Fragment key={i}>{poster(src)}</Fragment>
                ) : (
                  <picture key={i}>
                    <source media={WIDE_LAYOUT} srcSet={src} />
                    {poster(BLANK)}
                  </picture>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        collage && (
          <picture className={styles.media}>
            {welcomeHeroMobile && <source media="(max-width: 700px)" srcSet={welcomeHeroMobile} />}
            <img src={collage} alt="" className={styles.image} fetchPriority="high" />
          </picture>
        )
      )}
      <div className={styles.shade} aria-hidden="true" />

      <div className={styles.content}>
        <h1 id="welcome-heading" className={styles.heading}>
          {HEADING.split(" ").map((word, i) => (
            <span key={i}>
              {i > 0 && " "}
              <span className={`${styles.word} ${styles.enter}`} style={delay(i * 70)}>
                {word}
              </span>
            </span>
          ))}
        </h1>
        <p className={`${styles.lead} ${styles.enter}`} style={delay(420)}>
          Find aftenens film i ni genrer, og gem resten på din egen liste.
        </p>
        <nav aria-label="Genrer">
          <ul className={styles.genres}>
            {GENRES.map((genre, i) => (
              <li key={genre.slug} className={styles.enter} style={delay(560 + i * 40)}>
                <Link href={`/genre/${genre.slug}`} className={styles.genre}>
                  {genre.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <a href="#genrer" className={`${styles.cta} ${styles.enter}`} style={delay(950)}>
          Gå til filmene
        </a>
      </div>

      {moving && <HeroLaneWatcher />}
    </section>
  );
}
