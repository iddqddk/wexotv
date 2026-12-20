import type { Metadata } from "next";
import { connection } from "next/server";
import { ErrorNotice } from "@/components/ErrorNotice";
import { GenreRow } from "@/components/GenreRow";
import { WelcomeHero } from "@/components/WelcomeHero";
import { countLabel } from "@/lib/format";
import { GENRES } from "@/lib/genres";
import { pickHeroLanes } from "@/lib/hero-posters";
import { discoverMoviesByGenre, discoverShowsByGenre } from "@/lib/tmdb";
import styles from "./page.module.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** How many posters each front-page row shows. The count in the heading is still TMDB's full total. */
const ROW_SIZE = 12;

/**
 * The front page: the welcome hero, then a row per genre for films (all nine of the
 * task's genres) and for series (the six TMDB has as TV genres; see lib/genres.ts).
 * Each row shows the genre's title, TMDB's total count and a few posters with
 * titles; film rows also link to the genre's full list (the task's genre page).
 */
export default async function HomePage() {
  // Render on each request instead of at build time, so `next build` never
  // needs the TMDB token. The TMDB answers themselves are still cached for an
  // hour inside lib/tmdb.ts, so this stays fast.
  await connection();

  const tvGenres = GENRES.filter((genre) => genre.tv !== null);

  // All 9 + 6 requests run in parallel. Each row handles its own failure,
  // so one bad answer never hides the rest of the page.
  const [movieRows, showRows] = await Promise.all([
    Promise.all(GENRES.map((genre) => discoverMoviesByGenre(genre.movieGenreId))),
    Promise.all(tvGenres.map((genre) => discoverShowsByGenre(genre.tv!.genreId))),
  ]);

  // If nothing at all could be fetched (e.g. no token), one message beats fifteen identical ones.
  const allResults = [...movieRows, ...showRows];
  const firstFailure = allResults[0].ok ? null : allResults[0].reason;
  if (firstFailure && allResults.every((r) => !r.ok && r.reason === firstFailure)) {
    return (
      <>
        <WelcomeHero lanes={[]} />
        <section id="genrer" className={`page ${styles.section}`} aria-labelledby="film-heading">
          <h2 id="film-heading" className="visually-hidden">
            Film efter genre
          </h2>
          <ErrorNotice reason={firstFailure} />
        </section>
      </>
    );
  }

  // The hero's moving posters come from the movie rows we already have: no extra TMDB calls.
  // Five lanes fill the hero from edge to edge on desktop; phones show only the first two.
  const heroLanes = pickHeroLanes(
    movieRows.map((result) => (result.ok ? result.data.items : [])),
    5,
  );

  return (
    <>
      <WelcomeHero lanes={heroLanes} />

      <section id="genrer" className={`page ${styles.section}`} aria-labelledby="film-heading">
        {/* Right under the hero the genre rows speak for themselves; screen readers still get the section title. */}
        <h2 id="film-heading" className="visually-hidden">
          Film efter genre
        </h2>
        {GENRES.map((genre, index) => {
          const result = movieRows[index];
          return (
            <GenreRow
              key={genre.slug}
              id={`film-${genre.slug}`}
              heading={genre.name}
              countText={result.ok ? countLabel(result.data.totalResults, "movie") : undefined}
              seeAll={{ href: `/genre/${genre.slug}`, label: `Se alle i ${genre.name}` }}
              failure={result.ok ? undefined : result.reason}
              items={
                result.ok
                  ? result.data.items.slice(0, ROW_SIZE).map((movie) => ({
                      ...movie,
                      href: `/movie/${movie.id}`,
                    }))
                  : []
              }
            />
          );
        })}
      </section>

      <section id="serier" className={`page ${styles.section}`} aria-labelledby="serier-heading">
        <h2 id="serier-heading" className={styles.sectionHeading}>
          Serier efter genre
        </h2>
        {tvGenres.map((genre, index) => {
          const result = showRows[index];
          const tv = genre.tv!;
          const isUmbrella = tv.match === "umbrella";
          return (
            <GenreRow
              key={genre.slug}
              id={`serier-${genre.slug}`}
              heading={isUmbrella ? tv.tmdbName : `${genre.name}-serier`}
              countText={result.ok ? countLabel(result.data.totalResults, "show") : undefined}
              failure={result.ok ? undefined : result.reason}
              items={
                result.ok
                  ? result.data.items.slice(0, ROW_SIZE).map((show) => ({ ...show, badge: "Serie", href: `/tv/${show.id}` }))
                  : []
              }
            />
          );
        })}
      </section>
    </>
  );
}
