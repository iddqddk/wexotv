/**
 * Pure functions that turn raw TMDB JSON into the small shapes our UI uses.
 * They live apart from lib/tmdb.ts (which talks to the network) so they can be
 * unit-tested without a token, a server or mocks.
 */

// ---------- Raw TMDB shapes (only the fields we read) ----------

export type RawVotes = {
  vote_average?: number;
  vote_count?: number;
};

export type RawMovie = RawVotes & {
  adult?: boolean;
  id: number;
  title?: string;
  release_date?: string;
  poster_path?: string | null;
};

export type RawShow = RawVotes & {
  adult?: boolean;
  id: number;
  name?: string;
  first_air_date?: string;
  poster_path?: string | null;
};

export type RawLogo = {
  file_path: string;
  iso_639_1?: string | null;
  aspect_ratio?: number;
  vote_average?: number;
};

export type RawPage<T> = {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
};

export type RawVideo = {
  key: string;
  site: string;
  type: string;
  official?: boolean;
};

export type RawMovieDetails = RawMovie & {
  overview?: string;
  translations?: {
    translations?: { iso_639_1: string; iso_3166_1: string; data?: { overview?: string | null } }[];
  };
  tagline?: string;
  images?: { logos?: RawLogo[] };
  /** Age ratings per country (append_to_response=release_dates). */
  release_dates?: { results?: { iso_3166_1: string; release_dates?: { certification?: string }[] }[] };
  backdrop_path?: string | null;
  runtime?: number | null;
  genres?: { id: number; name: string }[];
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path?: string | null; order?: number }[];
    crew?: { id: number; name: string; job?: string }[];
  };
  videos?: { results?: RawVideo[] };
};

export type RawShowDetails = RawShow & Pick<RawMovieDetails,
  "overview" | "translations" | "tagline" | "images" | "backdrop_path" | "genres" | "credits" | "videos"
> & {
  /** Age ratings per country (append_to_response=content_ratings). */
  content_ratings?: { results?: { iso_3166_1: string; rating?: string }[] };
  created_by?: { name: string }[];
  number_of_seasons?: number;
  number_of_episodes?: number;
};

// ---------- Our UI shapes ----------

/** TMDB's audience score, 0–10. Null when too few people have voted to trust it. */
export type Rating = { average: number; votes: number };

export type MovieSummary = {
  id: number;
  title: string;
  year: string | null;
  posterPath: string | null;
  rating: Rating | null;
};

export type ShowSummary = MovieSummary;

/** An age rating and the country it is from ("DK" first, "US" as fallback). */
export type Certification = { code: string; country: "DK" | "US" };

/** The title's own logo (transparent image), used instead of the text title. */
export type TitleLogo = { path: string; aspectRatio: number };

export type Paged<T> = {
  items: T[];
  page: number;
  /** Pages we can actually request (TMDB caps discover at MAX_DISCOVER_PAGE). */
  totalPages: number;
  /** The real total from TMDB, also when it is larger than what can be paged. */
  totalResults: number;
};

export type CastMember = {
  id: number;
  name: string;
  character: string | null;
  profilePath: string | null;
};

export type MovieDetails = MovieSummary & {
  overview: string;
  overviewLanguage: "da" | "en" | null;
  backdropPath: string | null;
  runtime: number | null;
  genres: { id: number; name: string }[];
  cast: CastMember[];
  directors: string[];
  trailerKey: string | null;
  tagline: string | null;
  logo: TitleLogo | null;
  certification: Certification | null;
};

/**
 * TMDB's /discover endpoints refuse page numbers above 500 (verified against
 * the live API: page 501 returns HTTP 400), so at most 500 x 20 = 10,000
 * titles per genre are reachable even when total_results is higher.
 */
export const MAX_DISCOVER_PAGE = 500;

/**
 * TMDB's /discover never reports more than 20,001 results (verified live:
 * 8 of our 9 genres return exactly 20001, also when split by release date).
 * Anything above this number means "at least 20,000", not an exact count.
 */
export const TOTAL_RESULTS_CAP = 20000;

export function isCappedTotal(totalResults: number): boolean {
  return totalResults > TOTAL_RESULTS_CAP;
}

/** TMDB always answers /discover in pages of 20. */
export const TMDB_PAGE_SIZE = 20;

/**
 * Our genre pages show 24 titles: it divides evenly into 2, 3, 4, 6 and 8
 * columns, so the grid never ends with a half-empty row (unless it is the
 * very last page). One of our pages therefore spans two TMDB pages.
 */
export const GENRE_PAGE_SIZE = 24;

/** Which TMDB pages hold our `page`, and how many titles to skip on the first. */
export function tmdbPagesFor(page: number, size = GENRE_PAGE_SIZE) {
  const start = (page - 1) * size;
  const first = Math.floor(start / TMDB_PAGE_SIZE) + 1;
  const last = Math.min(Math.floor((start + size - 1) / TMDB_PAGE_SIZE) + 1, MAX_DISCOVER_PAGE);
  return { first, last, skip: start - (first - 1) * TMDB_PAGE_SIZE };
}

/** Our last page number: only the titles TMDB lets us page through count. */
export function sitePageCount(tmdbTotalPages: number, totalResults: number, size = GENRE_PAGE_SIZE) {
  const reachable = Math.min(totalResults, tmdbTotalPages * TMDB_PAGE_SIZE);
  return Math.ceil(reachable / size);
}

/** The highest page number that can hold anything at all. */
export const MAX_GENRE_PAGE = Math.ceil((MAX_DISCOVER_PAGE * TMDB_PAGE_SIZE) / GENRE_PAGE_SIZE);

/**
 * Joins consecutive TMDB pages into one of ours. Popularity can shift between
 * two requests, so the same title may turn up on both pages: keep it once.
 */
export function joinPages<T extends { id: number }>(
  pages: Paged<T>[],
  page: number,
  size = GENRE_PAGE_SIZE,
): Paged<T> {
  const { skip } = tmdbPagesFor(page, size);
  const seen = new Set<number>();
  const items = pages
    .flatMap((p) => p.items)
    .slice(skip)
    .filter((item) => !seen.has(item.id) && seen.add(item.id))
    .slice(0, size);
  const { totalPages, totalResults } = pages[0];
  return { items, page, totalPages: sitePageCount(totalPages, totalResults, size), totalResults };
}

/** How many cast members we show on a movie page. */
export const CAST_LIMIT = 12;

// ---------- Mappers ----------

export function yearFrom(date: string | undefined | null): string | null {
  // TMDB uses "" for unknown dates, and "YYYY-MM-DD" otherwise.
  const match = date?.match(/^(\d{4})/);
  return match ? match[1] : null;
}

/** Below this many votes a score says more about a few fans than about the title. */
export const MIN_VOTES = 50;

export function toRating(raw: RawVotes): Rating | null {
  const average = raw.vote_average ?? 0;
  const votes = raw.vote_count ?? 0;
  if (votes < MIN_VOTES || average <= 0) return null;
  return { average: Math.round(average * 10) / 10, votes };
}

export function toMovieSummary(raw: RawMovie): MovieSummary {
  return {
    id: raw.id,
    title: raw.title?.trim() || "Ukendt titel",
    year: yearFrom(raw.release_date),
    posterPath: raw.poster_path ?? null,
    rating: toRating(raw),
  };
}

/**
 * The Danish age rating if TMDB has one, otherwise the American one.
 * Works for both films (release_dates) and series (content_ratings).
 */
export function pickCertification(
  countries: { iso_3166_1: string; codes: (string | undefined)[] }[] | undefined,
): Certification | null {
  for (const country of ["DK", "US"] as const) {
    const entry = countries?.find((c) => c.iso_3166_1 === country);
    const code = entry?.codes.map((c) => c?.trim()).find(Boolean);
    if (code) return { code, country };
  }
  return null;
}

/** The English logo with the most votes; null if TMDB has none. */
export function pickLogo(logos: RawLogo[] | undefined): TitleLogo | null {
  const best = (logos ?? [])
    .filter((logo) => logo.iso_639_1 === "en" && logo.file_path && (logo.aspect_ratio ?? 0) > 0)
    .sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0))[0];
  return best ? { path: best.file_path, aspectRatio: best.aspect_ratio! } : null;
}

export function recommendationsFor(id: number, movies: RawMovie[]): MovieSummary[] {
  return uniqueById(movies)
    .filter((movie) => movie.id !== id && !movie.adult && movie.title?.trim())
    .slice(0, 6)
    .map(toMovieSummary);
}

export function toShowSummary(raw: RawShow): ShowSummary {
  return {
    id: raw.id,
    title: raw.name?.trim() || "Ukendt titel",
    year: yearFrom(raw.first_air_date),
    posterPath: raw.poster_path ?? null,
    rating: toRating(raw),
  };
}

// Keep the first occurrence within a row. A movie can belong to several genres.
function uniqueById<T extends { id: number }>(items: T[]): T[] {
  const seen = new Set<number>();
  return items.filter((item) => {
    if (!item || !Number.isSafeInteger(item.id) || item.id <= 0 || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function toPaged<Raw extends { id: number }, Out>(raw: RawPage<Raw>, map: (item: Raw) => Out): Paged<Out> {
  return {
    items: uniqueById(raw.results).map(map),
    page: raw.page ?? 1,
    totalPages: Math.min(raw.total_pages ?? 0, MAX_DISCOVER_PAGE),
    totalResults: raw.total_results ?? 0,
  };
}

/**
 * Pick a YouTube trailer, or null if there is no suitable one.
 * Preference: official trailer > any trailer > official teaser > any teaser.
 * Other video types (featurettes, clips, behind the scenes) are ignored.
 */
export function pickTrailerKey(videos: RawVideo[] | undefined): string | null {
  const youtube = (videos ?? []).filter((v) => v.site === "YouTube" && v.key);
  const ranked = [
    youtube.find((v) => v.type === "Trailer" && v.official),
    youtube.find((v) => v.type === "Trailer"),
    youtube.find((v) => v.type === "Teaser" && v.official),
    youtube.find((v) => v.type === "Teaser"),
  ];
  return ranked.find(Boolean)?.key ?? null;
}

export function pickDirectors(crew: { name: string; job?: string }[] | undefined): string[] {
  const names = (crew ?? []).filter((person) => person.job === "Director").map((p) => p.name);
  return [...new Set(names)];
}

// Only localise the plot. The main en-US response keeps titles and genre names stable.
function description(raw: RawMovieDetails | RawShowDetails) {
  const danish = raw.translations?.translations?.find(
    (entry) => entry.iso_639_1 === "da" && entry.iso_3166_1 === "DK",
  )?.data?.overview?.trim();
  const overview = danish || raw.overview?.trim() || "";
  const overviewLanguage: MovieDetails["overviewLanguage"] = danish ? "da" : overview ? "en" : null;
  return { overview, overviewLanguage };
}

function commonDetails(raw: RawMovieDetails | RawShowDetails) {
  const billed = [...(raw.credits?.cast ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const cast = uniqueById(billed)
    .slice(0, CAST_LIMIT)
    .map((person) => ({
      id: person.id,
      name: person.name,
      character: person.character?.trim() || null,
      profilePath: person.profile_path ?? null,
    }));

  return {
    ...description(raw),
    backdropPath: raw.backdrop_path ?? null,
    genres: uniqueById(raw.genres ?? []),
    cast,
    trailerKey: pickTrailerKey(raw.videos?.results),
    tagline: raw.tagline?.trim() || null,
    logo: pickLogo(raw.images?.logos),
  };
}

export function toMovieDetails(raw: RawMovieDetails): MovieDetails {
  return {
    ...toMovieSummary(raw),
    ...commonDetails(raw),
    runtime: raw.runtime || null,
    directors: pickDirectors(raw.credits?.crew),
    certification: pickCertification(
      raw.release_dates?.results?.map((c) => ({
        iso_3166_1: c.iso_3166_1,
        codes: (c.release_dates ?? []).map((r) => r.certification),
      })),
    ),
  };
}

export function toShowDetails(raw: RawShowDetails) {
  return {
    ...toShowSummary(raw),
    ...commonDetails(raw),
    certification: pickCertification(
      raw.content_ratings?.results?.map((c) => ({ iso_3166_1: c.iso_3166_1, codes: [c.rating] })),
    ),
    creators: (raw.created_by ?? []).map((person) => person.name),
    seasons: raw.number_of_seasons || null,
    episodes: raw.number_of_episodes || null,
  };
}

/** Accept only positive whole numbers as movie IDs, so "abc" or "-1" never reach TMDB. */
export function parseMovieId(value: string): number | null {
  return /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null;
}

/** Read ?page= safely. Anything odd falls back to page 1. */
export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1;
}

/** One row in the header search: a film or a series. People are left out. */
export type SearchHit = MovieSummary & { kind: "movie" | "tv"; href: string };

export type RawSearchItem = (RawMovie & RawShow) & { media_type?: string; popularity?: number };

/** Max rows in the search dropdown: enough to choose from, short enough to scan. */
export const SEARCH_LIMIT = 8;

/** Queries are trimmed, and must be 2-80 characters to reach TMDB. */
export function cleanQuery(value: string | null | undefined): string | null {
  const query = (value ?? "").replace(/\s+/g, " ").trim();
  return query.length >= 2 && query.length <= 80 ? query : null;
}

/**
 * TMDB /search/multi mixes films, series and people, and its own order often
 * puts an obscure title above the one most people mean. The matches TMDB
 * found are re-ordered for typing-as-you-go:
 *   1. titles that start with what you typed ("dune" → "Dune: Part Two";
 *      a leading "The"/"A" is ignored, so "batman" finds "The Batman"),
 *   2. titles with a poster,
 *   3. the most popular.
 * Films and series only, no adult titles.
 */
export function toSearchHits(raw: RawPage<RawSearchItem>, query = "", limit = SEARCH_LIMIT): SearchHit[] {
  const typed = query.trim().toLowerCase();
  const startsWithQuery = (item: RawSearchItem) =>
    Number(
      typed !== "" &&
        (item.title ?? item.name ?? "")
          .toLowerCase()
          .replace(/^(the|a|an) /, "")
          .startsWith(typed.replace(/^(the|a|an) /, "")),
    );
  const ranked = [...(raw.results ?? [])].sort(
    (a, b) =>
      startsWithQuery(b) - startsWithQuery(a) ||
      Number(!!b.poster_path) - Number(!!a.poster_path) ||
      (b.popularity ?? 0) - (a.popularity ?? 0),
  );
  const hits: SearchHit[] = [];
  for (const item of ranked) {
    if (item.adult) continue;
    if (item.media_type === "movie") {
      hits.push({ ...toMovieSummary(item), kind: "movie", href: `/movie/${item.id}` });
    } else if (item.media_type === "tv") {
      hits.push({ ...toShowSummary(item), kind: "tv", href: `/tv/${item.id}` });
    }
    if (hits.length === limit) break;
  }
  return hits;
}
