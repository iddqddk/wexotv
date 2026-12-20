/**
 * The only file that talks to TMDB.
 *
 * - `server-only` makes the build fail if a Client Component ever imports this
 *   file, so the token can never end up in browser JavaScript.
 * - Auth follows TMDB's Getting Started guide: base URL
 *   https://api.themoviedb.org/3 and the API Read Access Token sent as
 *   `Authorization: Bearer <token>`.
 * - Every public function returns a `TmdbResult` instead of throwing, so pages
 *   can always show a clear message ("not found", "token missing",
 *   "TMDB unavailable") rather than crash.
 */
import "server-only";
import { cacheLife } from "next/cache";
import {
  joinPages,
  MAX_DISCOVER_PAGE,
  recommendationsFor,
  tmdbPagesFor,
  toMovieDetails,
  toMovieSummary,
  toPaged,
  toSearchHits,
  toShowSummary,
  type RawSearchItem,
  type SearchHit,
  toShowDetails,
  type RawShowDetails,
  type MovieDetails,
  type MovieSummary,
  type Paged,
  type RawMovie,
  type RawMovieDetails,
  type RawPage,
  type RawShow,
  type ShowSummary,
} from "./tmdb-mappers";

const API_BASE = "https://api.themoviedb.org/3";

export type TmdbFailure = "missing_token" | "not_found" | "unavailable";
export type TmdbResult<T> = { ok: true; data: T } | { ok: false; reason: TmdbFailure };

type FetchOutcome = { ok: true; json: unknown } | { ok: false; reason: "not_found" };

/**
 * Cached GET. Successful answers and 404s are cached for an hour, because
 * catalogue data changes slowly and a missing movie stays missing.
 *
 * Other failures (network, 401, 5xx, rate limit) are *thrown*: with
 * Next.js "use cache", a thrown error is not stored, so the next visitor
 * tries again instead of seeing a cached error for an hour.
 *
 * The token is read inside the function but is not an argument, so it is
 * never part of the cache key and never leaves the server.
 */
async function cachedGet(path: string, query: Record<string, string>): Promise<FetchOutcome> {
  "use cache";
  cacheLife("hours");

  const url = new URL(API_BASE + path);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);

  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: {
      accept: "application/json",
      Authorization: `Bearer ${process.env.TMDB_READ_ACCESS_TOKEN}`,
    },
  });

  if (response.status === 404) return { ok: false, reason: "not_found" };
  if (!response.ok) {
    throw new Error(`TMDB request to ${path} failed with HTTP ${response.status}`);
  }
  return { ok: true, json: await response.json() };
}

/** Wraps cachedGet: checks the token first and converts thrown errors to a result. */
async function tmdbGet<Raw, Out>(
  path: string,
  query: Record<string, string>,
  map: (raw: Raw) => Out,
): Promise<TmdbResult<Out>> {
  if (!process.env.TMDB_READ_ACCESS_TOKEN) return { ok: false, reason: "missing_token" };

  try {
    const outcome = await cachedGet(path, query);
    if (!outcome.ok) return outcome;
    return { ok: true, data: map(outcome.json as Raw) };
  } catch {
    // Fetch errors can include header values. Only log the application path.
    console.error("[tmdb] Request failed", path);
    return { ok: false, reason: "unavailable" };
  }
}

// Shared filters so the count on the front page and on the genre page always
// come from exactly the same query.
const DISCOVER_DEFAULTS = {
  include_adult: "false",
  language: "en-US",
  sort_by: "popularity.desc",
};

/**
 * Movies in one genre, most popular first. `totalResults` is TMDB's own
 * total for the query; it is what we display as "x film".
 */
export function discoverMoviesByGenre(
  genreId: number,
  page = 1,
): Promise<TmdbResult<Paged<MovieSummary>>> {
  const safePage = Math.min(Math.max(1, page), MAX_DISCOVER_PAGE);
  return tmdbGet<RawPage<RawMovie>, Paged<MovieSummary>>(
    "/discover/movie",
    { ...DISCOVER_DEFAULTS, with_genres: String(genreId), page: String(safePage) },
    (raw) => toPaged(raw, toMovieSummary),
  );
}

/**
 * One genre page of 24 movies (GENRE_PAGE_SIZE), built from the one or two
 * TMDB pages of 20 that hold them. Both are fetched in parallel and cached
 * like any other request. If only the second one fails, the page still shows
 * what the first one had rather than an error.
 */
export async function discoverGenrePage(
  genreId: number,
  page: number,
): Promise<TmdbResult<Paged<MovieSummary>>> {
  const { first, last } = tmdbPagesFor(page);
  const results = await Promise.all(
    Array.from({ length: last - first + 1 }, (_, i) => discoverMoviesByGenre(genreId, first + i)),
  );
  if (!results[0].ok) return results[0];
  const pages = results.flatMap((r) => (r.ok ? [r.data] : []));
  return { ok: true, data: joinPages(pages, page) };
}

/**
 * Films and series matching a free-text query, for the header search.
 * Cached per query like everything else, so repeated searches are instant.
 */
export function searchTitles(query: string): Promise<TmdbResult<SearchHit[]>> {
  return tmdbGet<RawPage<RawSearchItem>, SearchHit[]>(
    "/search/multi",
    { query, include_adult: "false", language: "en-US", page: "1" },
    (raw) => toSearchHits(raw, query),
  );
}

/** TV shows in one TMDB *TV* genre (different ID list than movies). */
export function discoverShowsByGenre(genreId: number): Promise<TmdbResult<Paged<ShowSummary>>> {
  return tmdbGet<RawPage<RawShow>, Paged<ShowSummary>>(
    "/discover/tv",
    { ...DISCOVER_DEFAULTS, with_genres: String(genreId), page: "1" },
    (raw) => toPaged(raw, toShowSummary),
  );
}

/** English title logos only: they replace an English title. */
const LOGO_LANGUAGE = { include_image_language: "en" };

/**
 * One movie with cast, crew, videos, title logos and age ratings in a single
 * request, using TMDB's `append_to_response` including translations for Danish descriptions.
 */
export function getMovieDetails(id: number): Promise<TmdbResult<MovieDetails>> {
  return tmdbGet<RawMovieDetails, MovieDetails>(
    `/movie/${id}`,
    { language: "en-US", append_to_response: "credits,videos,images,release_dates,translations", ...LOGO_LANGUAGE },
    (raw) => {
      if (raw.id !== id) throw new Error("Unexpected movie ID");
      return toMovieDetails(raw);
    },
  );
}

export function getRecommendations(id: number) {
  return tmdbGet<RawPage<RawMovie>, MovieSummary[]>(
    `/movie/${id}/recommendations`,
    { language: "en-US", page: "1" },
    (raw) => recommendationsFor(id, raw.results),
  );
}

export function getShowDetails(id: number) {
  return tmdbGet<RawShowDetails, ReturnType<typeof toShowDetails>>(
    `/tv/${id}`,
    { language: "en-US", append_to_response: "credits,videos,images,content_ratings,translations", ...LOGO_LANGUAGE },
    (raw) => {
      if (raw.id !== id) throw new Error("Unexpected series ID");
      return toShowDetails(raw);
    },
  );
}

export function getShowRecommendations(id: number) {
  return tmdbGet<RawPage<RawShow>, ShowSummary[]>(
    `/tv/${id}/recommendations`,
    { language: "en-US", page: "1" },
    (raw) => recommendationsFor(id, raw.results.map((show) => ({
      ...show, title: show.name, release_date: show.first_air_date,
    }))),
  );
}
