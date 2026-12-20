import { Suspense } from "react";
import { BackLink } from "./BackLink";
import { GenreRow } from "@/components/GenreRow";
import { ScrollRow } from "@/components/ScrollRow";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ErrorNotice } from "@/components/ErrorNotice";
import { MyListButton } from "@/components/MyListButton";
import { PosterImage } from "@/components/PosterImage";
import { HeroTrailerVideo, TrailerControls, TrailerProvider } from "@/components/HeroTrailer";
import { StarIcon } from "@/components/StarIcon";
import { certificationLabel, formatCount, formatScore } from "@/lib/format";
import { getGenreByMovieGenreId } from "@/lib/genres";
import { tmdbImageUrl } from "@/lib/images";
import { PosterCarousel } from "@/components/PosterCarousel";
import {
  discoverMoviesByGenre,
  discoverShowsByGenre,
  getMovieDetails,
  getRecommendations,
  getShowDetails,
  getShowRecommendations,
} from "@/lib/tmdb";
import { parseMovieId } from "@/lib/tmdb-mappers";
import styles from "./TitleDetails.module.css";

/**
 * The page with all information about one film or series (/movie/[id] and /tv/[id]).
 * The task's required fields: title, description ("Handling"), release year, cover
 * (poster), backdrop, genres, actors ("Medvirkende") and directors ("Instruktør",
 * or "Skabt af" for a series). Extras: rating, age rating, runtime, a tagline,
 * the title's logo, a muted trailer over the backdrop (the optional YouTube
 * player), "Gem på Min liste" and recommendations.
 *
 * It is a server component: TMDB is asked on the server (the token never reaches
 * the browser), and only the small interactive parts (the list button, the trailer
 * controls, the back arrow) are client components.
 */

function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} t ${m} min` : `${m} min`;
}

type Kind = "movie" | "tv";

export async function TitleDetails({ id, kind }: { id: string; kind: Kind }) {
  // "abc", "0" or "-5" never reach TMDB; they go straight to our 404 page.
  const titleId = parseMovieId(id);
  if (titleId === null) notFound();

  const result = await (kind === "tv" ? getShowDetails(titleId) : getMovieDetails(titleId));
  if (!result.ok) {
    if (result.reason === "not_found") notFound();
    return (
      <div className={`page ${styles.errorPage}`}>
        <ErrorNotice reason={result.reason} />
      </div>
    );
  }

  // One shape for both kinds (lib/tmdb-mappers.ts); a series has creators instead of directors.
  const movie = result.data;
  const series = "creators" in movie;
  const names = series ? movie.creators : movie.directors;
  const backdrop = tmdbImageUrl(movie.backdropPath, "w1280");
  const logoSrc = movie.logo && tmdbImageUrl(movie.logo.path, "w500");
  const logo = movie.logo && logoSrc ? { src: logoSrc, aspectRatio: movie.logo.aspectRatio } : null;
  const poster = (
    <PosterImage
      path={movie.posterPath}
      title={movie.title}
      detail
      sizes="(min-width: 1000px) 240px, (min-width: 700px) 168px, 56vw"
      priority
    />
  );

  const page = (
    <article className={styles.details}>
      <BackLink />
      <div className={`page-enter ${styles.backdrop}`} aria-hidden="true">
        {backdrop && (
          <Image src={backdrop} alt="" fill preload sizes="100vw" className={styles.backdropImage} />
        )}
        {/* Muted trailer that fades in over the still image; only when TMDB has one. */}
        {movie.trailerKey && <HeroTrailerVideo />}
      </div>

      <div className={`page ${styles.layout}`}>
        <div className={styles.poster}>
          {/* The poster shows at once; the neighbours for the phone carousel stream in. */}
          <Suspense fallback={<PosterCarousel>{poster}</PosterCarousel>}>
            <PosterWithNeighbours kind={kind} id={movie.id} genres={movie.genres}>
              {poster}
            </PosterWithNeighbours>
          </Suspense>
        </div>

        <div className={`page-enter ${styles.info}`}>
          <h1 className={`${styles.title} ${logo ? styles.hasLogo : ""}`}>
            {logo && (
              // TMDB logos can be SVG, which next/image refuses; it is a single small image.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo.src}
                alt=""
                width={500}
                height={Math.round(500 / logo.aspectRatio)}
                className={styles.logo}
                decoding="async"
              />
            )}
            <span className={styles.titleText}>{movie.title}</span>
          </h1>

          {movie.tagline && <p className={styles.tagline}>{movie.tagline}</p>}

          <ul className={styles.facts} aria-label="Fakta">
            {movie.rating && (
              <li className={styles.scoreItem} title="Gennemsnit af brugernes stemmer på TMDB">
                <span className={styles.score}>
                  <StarIcon size={16} />
                  <span className="visually-hidden">Bedømmelse </span>
                  {formatScore(movie.rating.average)}
                  <span className={styles.scoreMax}>/10</span>
                </span>
                <span className={styles.votes}>({formatCount(movie.rating.votes)} stemmer)</span>
              </li>
            )}
            {movie.certification && (
              <li className={styles.certItem}>
                <span
                  className={styles.cert}
                  title={certificationLabel(movie.certification.code, movie.certification.country)}
                >
                  <span aria-hidden="true">{movie.certification.code}</span>
                  <span className="visually-hidden">
                    {certificationLabel(movie.certification.code, movie.certification.country)}
                  </span>
                </span>
              </li>
            )}
            {series && <li>Serie</li>}
            {movie.year && <li>{movie.year}</li>}
            {series && movie.seasons && <li>{movie.seasons} {movie.seasons === 1 ? "sæson" : "sæsoner"}</li>}
            {series && movie.episodes && <li>{movie.episodes} afsnit</li>}
            {!series && movie.runtime && <li>{formatRuntime(movie.runtime)}</li>}
          </ul>

          {movie.genres.length > 0 && (
            <ul className={styles.genres} aria-label="Genrer">
              {movie.genres.map((genre) => {
                // Genres we have a page for become links; the rest are plain tags.
                const ours = !series && getGenreByMovieGenreId(genre.id);
                return (
                  <li key={genre.id}>
                    {ours ? (
                      <Link href={`/genre/${ours.slug}`} className={styles.genreLink}>
                        {genre.name}
                      </Link>
                    ) : (
                      <span className={styles.genreTag}>{genre.name}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className={styles.actions}>
            <MyListButton
              movie={{ kind, id: movie.id, title: movie.title, posterPath: movie.posterPath, year: movie.year }}
            />
            {movie.trailerKey && <TrailerControls />}
          </div>
        </div>

        <section className={`page-enter ${styles.director}`} aria-labelledby="director-heading">
          <h2 id="director-heading" className={styles.sectionHeading}>
            {series ? "Skabt af" : names.length > 1 ? "Instruktører" : "Instruktør"}
          </h2>
          <p>{names.length > 0 ? names.join(", ") : "Ikke oplyst"}</p>
        </section>

        <section className={`page-enter ${styles.section}`} aria-labelledby="overview-heading">
          <h2 id="overview-heading" className={styles.sectionHeading}>
            Handling
            {movie.overviewLanguage === "en" && <span className={styles.language}> Engelsk</span>}
          </h2>
          <p className={styles.overview} lang={movie.overviewLanguage ?? "da"}>
            {movie.overview || "TMDB har ingen beskrivelse af denne titel endnu."}
          </p>
        </section>
      </div>

      <section className={`page page-enter ${styles.castSection}`} aria-labelledby="cast-heading">
        {movie.cast.length === 0 ? (
          <>
            <h2 id="cast-heading" className={styles.castHeading}>Medvirkende</h2>
            <p className={styles.muted}>TMDB har ingen rolleliste for denne titel.</p>
          </>
        ) : (
          <ScrollRow
            id={`cast-${kind}-${movie.id}`}
            heading="Medvirkende"
            noun="person"
            titleGroup={<h2 id="cast-heading" className={styles.castHeading}>Medvirkende</h2>}
          >
            {movie.cast.map((person) => {
              const photo = tmdbImageUrl(person.profilePath, "w185");
              return (
                <li key={person.id} className={styles.person}>
                  <div className={styles.photo}>
                    {photo ? (
                      <Image src={photo} alt="" fill sizes="88px" className={styles.photoImage} />
                    ) : (
                      <span aria-hidden="true">{person.name.charAt(0)}</span>
                    )}
                  </div>
                  <span className={styles.personName}>{person.name}</span>
                  {person.character && <span className={styles.muted}>{person.character}</span>}
                </li>
              );
            })}
          </ScrollRow>
        )}
      </section>

      <Suspense fallback={null}>
        <Recommendations kind={kind} id={movie.id} />
      </Suspense>
    </article>
  );

  // The trailer's video (in the backdrop) and its buttons (by the title) sit far
  // apart on the page, so they share their state through this provider.
  return movie.trailerKey ? (
    <TrailerProvider youtubeKey={movie.trailerKey} title={movie.title}>
      {page}
    </TrailerProvider>
  ) : (
    page
  );
}

/**
 * The previous and next title for the phone carousel: neighbours in the same
 * list as the genre's row on the front page (same query, so same order and a
 * shared cache). Films use the first of their genres we have a row for; series
 * use their first TMDB TV genre. The list wraps around at both ends.
 */
async function PosterWithNeighbours({
  kind,
  id,
  genres,
  children,
}: {
  kind: Kind;
  id: number;
  genres: { id: number; name: string }[];
  children: React.ReactNode;
}) {
  const ours = kind === "movie" ? genres.map((g) => getGenreByMovieGenreId(g.id)).find(Boolean) : undefined;
  const genreId = kind === "movie" ? ours?.movieGenreId : genres[0]?.id;
  const label = kind === "movie" ? ours?.name : genres[0]?.name;
  if (!genreId) return <PosterCarousel>{children}</PosterCarousel>;

  const result = await (kind === "tv" ? discoverShowsByGenre(genreId) : discoverMoviesByGenre(genreId));
  const others = result.ok ? result.data.items : [];
  if (others.filter((item) => item.id !== id).length < 2) return <PosterCarousel>{children}</PosterCarousel>;

  const index = others.findIndex((item) => item.id === id);
  const at = (i: number) => {
    const item = others[(i + others.length) % others.length];
    return { href: `/${kind}/${item.id}`, title: item.title, posterPath: item.posterPath };
  };
  // Not in the list (e.g. an older title): offer the list's last and first title.
  const prev = index === -1 ? at(-1) : at(index - 1);
  const next = index === -1 ? at(0) : at(index + 1);

  return (
    <PosterCarousel prev={prev} next={next} label={label}>
      {children}
    </PosterCarousel>
  );
}

// Stream separately so the movie and its controls never wait for suggestions.
async function Recommendations({ id, kind }: { id: number; kind: Kind }) {
  const result = await (kind === "tv" ? getShowRecommendations(id) : getRecommendations(id));
  if (!result.ok || !result.data.length) return null;

  return (
    <div className={`page page-enter ${styles.recommendations}`}>
      <GenreRow
        id={`similar-${kind}-${id}`}
        heading={kind === "tv" ? "Lignende serier" : "Lignende film"}
        items={result.data.map((movie) => ({ ...movie, href: `/${kind}/${movie.id}` }))}
      />
    </div>
  );
}
