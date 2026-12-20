/**
 * Genre mapping: our nine front-page genres -> TMDB genre IDs.
 *
 * TMDB keeps two separate genre lists, one for movies (/genre/movie/list)
 * and one for TV (/genre/tv/list). The IDs below were checked against both
 * live endpoints (see `npm run verify:tmdb`), not guessed.
 *
 * TV mapping rules:
 *  - "exact":    TMDB has a TV genre with the same meaning and name.
 *  - "umbrella": TMDB only has a broader combined TV genre
 *                (e.g. "Action & Adventure"). We show it, but label it as a
 *                combined category so it never looks like a precise match.
 *  - null:       no meaningful TV genre exists. We show no series instead of
 *                inventing a match, and explain why in `tvNote`.
 */

export type TvMatch = {
  genreId: number;
  /** The genre name exactly as TMDB spells it for TV. */
  tmdbName: string;
  match: "exact" | "umbrella";
};

export type GenreConfig = {
  /** Used in our URLs: /genre/action */
  slug: string;
  /** Display name, also TMDB's English movie genre name. */
  name: string;
  movieGenreId: number;
  tv: TvMatch | null;
  /** Why there is no TV row (only when tv is null). */
  tvNote?: string;
};

export const GENRES: readonly GenreConfig[] = [
  {
    slug: "action",
    name: "Action",
    movieGenreId: 28,
    tv: { genreId: 10759, tmdbName: "Action & Adventure", match: "umbrella" },
  },
  {
    slug: "comedy",
    name: "Comedy",
    movieGenreId: 35,
    tv: { genreId: 35, tmdbName: "Comedy", match: "exact" },
  },
  {
    slug: "thriller",
    name: "Thriller",
    movieGenreId: 53,
    tv: null,
    tvNote:
      "TMDB har ingen Thriller-genre for serier. Mystery og Crime ligger tæt på, men er ikke det samme.",
  },
  {
    slug: "war",
    name: "War",
    movieGenreId: 10752,
    tv: { genreId: 10768, tmdbName: "War & Politics", match: "umbrella" },
  },
  {
    slug: "romance",
    name: "Romance",
    movieGenreId: 10749,
    tv: null,
    tvNote:
      "TMDB har ingen Romance-genre for serier. Soap er en anden kategori, så den bruger vi ikke.",
  },
  {
    slug: "drama",
    name: "Drama",
    movieGenreId: 18,
    tv: { genreId: 18, tmdbName: "Drama", match: "exact" },
  },
  {
    slug: "crime",
    name: "Crime",
    movieGenreId: 80,
    tv: { genreId: 80, tmdbName: "Crime", match: "exact" },
  },
  {
    slug: "documentary",
    name: "Documentary",
    movieGenreId: 99,
    tv: { genreId: 99, tmdbName: "Documentary", match: "exact" },
  },
  {
    slug: "horror",
    name: "Horror",
    movieGenreId: 27,
    tv: null,
    tvNote: "TMDB har ingen Horror-genre for serier.",
  },
];

export function getGenreBySlug(slug: string): GenreConfig | undefined {
  return GENRES.find((genre) => genre.slug === slug);
}

/** Lets the movie page link a TMDB genre back to our own genre page. */
export function getGenreByMovieGenreId(id: number): GenreConfig | undefined {
  return GENRES.find((genre) => genre.movieGenreId === id);
}
