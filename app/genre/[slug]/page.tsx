import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ErrorNotice } from "@/components/ErrorNotice";
import { MovieCard } from "@/components/MovieCard";
import { Pagination } from "@/components/Pagination";
import { countLabel, formatCount } from "@/lib/format";
import { getGenreBySlug } from "@/lib/genres";
import { discoverGenrePage } from "@/lib/tmdb";
import {
  isCappedTotal,
  MAX_DISCOVER_PAGE,
  MAX_GENRE_PAGE,
  parsePage,
  TMDB_PAGE_SIZE,
  TOTAL_RESULTS_CAP,
} from "@/lib/tmdb-mappers";
import styles from "./page.module.css";

/**
 * A page showing all films in one genre: /genre/[slug], e.g. /genre/action.
 * Shows the genre's title and TMDB's total count, and the films with title and
 * poster, each linking to its own page. Pagination (the optional extra) keeps it
 * fast: 24 films per page, and the page number sits in the address (?page=3), so
 * every page can be shared, bookmarked and reached with the browser's back button.
 */

export async function generateMetadata({ params, searchParams }: PageProps<"/genre/[slug]">): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const genre = getGenreBySlug(slug);
  if (!genre) return { title: "Genre ikke fundet" };

  const page = parsePage(query.page);
  // Page 2 and on get their own title and address; page 1 is the plain genre URL.
  const suffix = page > 1 ? ` – side ${formatCount(page)}` : "";
  const title = `${genre.name}: film${suffix}`;
  const description = `De mest populære film i genren ${genre.name} fra TMDB, 24 pr. side med plakat, år og bedømmelse.`;
  const path = page > 1 ? `/genre/${genre.slug}?page=${page}` : `/genre/${genre.slug}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path },
  };
}

export default async function GenrePage({ params, searchParams }: PageProps<"/genre/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  const genre = getGenreBySlug(slug);
  if (!genre) notFound();

  const page = parsePage(query.page);
  const basePath = `/genre/${genre.slug}`;

  // The same header for every outcome below: results, an error, or a page out of range.
  const header = (count?: string) => (
    <header className={styles.header}>
      <Link href="/#genrer" className={styles.back}>
        Alle genrer
      </Link>
      <h1 className={styles.title}>{genre.name}</h1>
      {count && <p className={styles.count}>{count}</p>}
    </header>
  );

  // TMDB refuses pages above 500 (of 20), so pages past that never ask.
  if (page > MAX_GENRE_PAGE) {
    return (
      <div className={`page ${styles.wrap}`}>
        {header()}
        <PageOutOfRange basePath={basePath} />
      </div>
    );
  }

  // 24 per page (GENRE_PAGE_SIZE), so every grid row is full.
  const result = await discoverGenrePage(genre.movieGenreId, page);
  if (!result.ok) {
    return (
      <div className={`page ${styles.wrap}`}>
        {header()}
        <ErrorNotice reason={result.reason} />
      </div>
    );
  }

  const { items, totalPages, totalResults } = result.data;
  // Beyond TMDB's page 500 the rest of the total can't be reached.
  const reachable = MAX_DISCOVER_PAGE * TMDB_PAGE_SIZE;
  const capped = totalResults > reachable;

  return (
    <div key={page} className={`page ${styles.wrap}`}>
      {header(countLabel(totalResults, "movie"))}

      {items.length === 0 ? (
        page > 1 ? (
          <PageOutOfRange basePath={basePath} />
        ) : (
          <p className={styles.muted}>TMDB har ingen film i denne genre lige nu.</p>
        )
      ) : (
        <>
          <p className={styles.pageInfo}>
            Side {formatCount(page)} af {formatCount(totalPages)}. Mest populære først.
          </p>
          <ul className={styles.grid}>
            {items.map((movie, index) => (
              <li key={movie.id}>
                <MovieCard
                  title={movie.title}
                  year={movie.year}
                  posterPath={movie.posterPath}
                  rating={movie.rating}
                  href={`/movie/${movie.id}`}
                  sizes="(min-width: 1100px) 16vw, (min-width: 760px) 24vw, (min-width: 560px) 32vw, 48vw"
                  priority={index < 6}
                />
              </li>
            ))}
          </ul>
          <Pagination basePath={basePath} page={page} totalPages={totalPages} />
          {capped && (
            <p className={styles.limit}>
              TMDB lader os bladre gennem de første {formatCount(reachable)} film i en genre (
              {formatCount(totalPages)} sider her).
              {isCappedTotal(totalResults) &&
                ` TMDB oplyser heller ikke antal over ${formatCount(TOTAL_RESULTS_CAP)}, så det præcise tal for ${genre.name} er ukendt.`}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function PageOutOfRange({ basePath }: { basePath: string }) {
  return (
    <div className={styles.outOfRange}>
      <p>Den side findes ikke i denne genre.</p>
      <Link href={basePath}>Gå til side 1</Link>
    </div>
  );
}
