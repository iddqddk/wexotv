import { describe, expect, it } from "vitest";
import {
  MAX_DISCOVER_PAGE,
  MIN_VOTES,
  pickCertification,
  pickLogo,
  toRating,
  recommendationsFor,
  parseMovieId,
  parsePage,
  pickDirectors,
  pickTrailerKey,
  toMovieDetails,
  toShowDetails,
  toMovieSummary,
  toPaged,
  yearFrom,
  joinPages,
  MAX_GENRE_PAGE,
  sitePageCount,
  tmdbPagesFor,
  cleanQuery,
  toSearchHits,
} from "../lib/tmdb-mappers";
import { tmdbImageUrl } from "../lib/images";

describe("TMDB → UI mapping", () => {
  it("keeps a missing poster as null so the UI can show its placeholder", () => {
    const movie = toMovieSummary({ id: 1, title: "No Poster", release_date: "", poster_path: null });
    expect(movie).toEqual({ id: 1, title: "No Poster", year: null, posterPath: null, rating: null });
    expect(tmdbImageUrl(movie.posterPath, "w342")).toBeNull();
  });

  it("builds full image URLs from TMDB paths", () => {
    expect(tmdbImageUrl("/abc.jpg", "w342")).toBe("https://image.tmdb.org/t/p/w342/abc.jpg");
  });

  it("falls back to a readable title", () => {
    expect(toMovieSummary({ id: 2, title: "  " }).title).toBe("Ukendt titel");
  });

  it("reads the year from TMDB dates", () => {
    expect(yearFrom("1999-03-31")).toBe("1999");
    expect(yearFrom("")).toBeNull();
    expect(yearFrom(undefined)).toBeNull();
  });

  it("uses TMDB's total_results as the count, not the number of items on the page", () => {
    const paged = toPaged(
      { page: 1, results: [{ id: 1, title: "A" }], total_pages: 1902, total_results: 38031 },
      toMovieSummary,
    );
    expect(paged.items).toHaveLength(1);
    expect(paged.totalResults).toBe(38031);
    // ...but only pages TMDB will actually serve are offered for paging.
    expect(paged.totalPages).toBe(MAX_DISCOVER_PAGE);
  });

  it("drops duplicate and invalid IDs without changing the reported total", () => {
    const results = [{ id: 8, title: "First" }, { id: 0 }, { id: 8 }, { id: -5 }];
    const page = toPaged({ results, page: 1, total_pages: 1, total_results: 4 }, toMovieSummary);
    expect(page.items.map((item) => item.title)).toEqual(["First"]);
    expect(page.totalResults).toBe(4);
  });

  it("keeps up to six unique recommendations in TMDB order", () => {
    const movies = Array.from({ length: 10 }, (_, id) => ({ id, title: `Movie ${id}` }));
    const items = recommendationsFor(2, [
      { id: 21, adult: true, title: "Excluded" },
      { id: 22, title: " " },
      movies[3],
      ...movies,
    ]);
    expect(items.map((movie) => movie.id)).toEqual([3, 1, 4, 5, 6, 7]);
    expect(recommendationsFor(1, [movies[1]])).toEqual([]);
  });

  it("handles an empty TMDB answer", () => {
    const paged = toPaged({ page: 1, results: [], total_pages: 0, total_results: 0 }, toMovieSummary);
    expect(paged).toEqual({ items: [], page: 1, totalPages: 0, totalResults: 0 });
  });
});

describe("Movie page details", () => {
  const translation = (overview: string) => ({
    translations: [{ iso_639_1: "da", iso_3166_1: "DK", data: { overview } }],
  });

  it("uses the Danish plot for both kinds without changing their titles", () => {
    const raw = { id: 8, overview: "English", translations: translation(" Dansk ") };
    expect(toMovieDetails({ ...raw, title: "Movie" })).toMatchObject({
      title: "Movie", overview: "Dansk", overviewLanguage: "da",
    });
    expect(toShowDetails({ ...raw, name: "Series" })).toMatchObject({
      title: "Series", overview: "Dansk", overviewLanguage: "da",
    });
  });

  it("labels the English fallback and leaves missing plots unlabelled", () => {
    expect(toShowDetails({ id: 1, name: "A", translations: translation("  "), overview: "English" }))
      .toMatchObject({ overview: "English", overviewLanguage: "en" });
    expect(toMovieDetails({ id: 2, title: "B" })).toMatchObject({ overview: "", overviewLanguage: null });
  });

  it("maps series names, creators and season counts without film metadata", () => {
    const show = toShowDetails({
      id: 8, name: "Example", first_air_date: "2020-03-01",
      number_of_seasons: 3, number_of_episodes: 24, created_by: [{ name: "Alex" }],
    });
    expect(show).toMatchObject({
      title: "Example", year: "2020", creators: ["Alex"], seasons: 3, episodes: 24,
    });
    expect(show).not.toHaveProperty("runtime");
  });

  it("prefers an official YouTube trailer and ignores other sites and types", () => {
    const key = pickTrailerKey([
      { key: "vimeo1", site: "Vimeo", type: "Trailer", official: true },
      { key: "clip", site: "YouTube", type: "Clip", official: true },
      { key: "fanTrailer", site: "YouTube", type: "Trailer", official: false },
      { key: "official", site: "YouTube", type: "Trailer", official: true },
    ]);
    expect(key).toBe("official");
  });

  it("returns no trailer when there is no suitable video", () => {
    expect(pickTrailerKey([{ key: "x", site: "YouTube", type: "Featurette" }])).toBeNull();
    expect(pickTrailerKey(undefined)).toBeNull();
  });

  it("finds directors among the crew, without duplicates", () => {
    expect(
      pickDirectors([
        { name: "Lana Wachowski", job: "Director" },
        { name: "Lana Wachowski", job: "Director" },
        { name: "Lilly Wachowski", job: "Director" },
        { name: "Joel Silver", job: "Producer" },
      ]),
    ).toEqual(["Lana Wachowski", "Lilly Wachowski"]);
  });

  it("orders cast by billing and limits the list", () => {
    const cast = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `Actor ${i}`, order: 19 - i }));
    const details = toMovieDetails({ id: 9, title: "Big Cast", credits: { cast } });
    expect(details.cast).toHaveLength(12);
    expect(details.cast[0].name).toBe("Actor 19");
    expect(details.directors).toEqual([]);
    expect(details.trailerKey).toBeNull();
  });
});

describe("Ratings, age ratings and logos", () => {
  it("rounds the score and hides it when too few people voted", () => {
    expect(toRating({ vote_average: 7.849, vote_count: 1200 })).toEqual({ average: 7.8, votes: 1200 });
    expect(toRating({ vote_average: 9.5, vote_count: MIN_VOTES - 1 })).toBeNull();
    expect(toRating({ vote_average: 0, vote_count: 500 })).toBeNull();
    expect(toRating({})).toBeNull();
  });

  it("prefers the Danish age rating, falls back to the American one and skips blanks", () => {
    expect(pickCertification([
      { iso_3166_1: "US", codes: ["PG-13"] },
      { iso_3166_1: "DK", codes: ["", "15"] },
    ])).toEqual({ code: "15", country: "DK" });
    expect(pickCertification([
      { iso_3166_1: "DK", codes: [""] },
      { iso_3166_1: "US", codes: ["R"] },
    ])).toEqual({ code: "R", country: "US" });
    expect(pickCertification([{ iso_3166_1: "FR", codes: ["12"] }])).toBeNull();
    expect(pickCertification(undefined)).toBeNull();
  });

  it("picks the best-voted English logo and ignores other languages", () => {
    expect(pickLogo([
      { file_path: "/de.png", iso_639_1: "de", aspect_ratio: 3, vote_average: 9 },
      { file_path: "/en-low.png", iso_639_1: "en", aspect_ratio: 2, vote_average: 4 },
      { file_path: "/en-top.png", iso_639_1: "en", aspect_ratio: 4, vote_average: 6 },
    ])).toEqual({ path: "/en-top.png", aspectRatio: 4 });
    expect(pickLogo([{ file_path: "/x.png", iso_639_1: null, aspect_ratio: 2 }])).toBeNull();
    expect(pickLogo(undefined)).toBeNull();
  });

  it("maps tagline, rating and age rating onto a movie page", () => {
    const movie = toMovieDetails({
      id: 5, title: "Example", tagline: "  Run.  ", vote_average: 8.04, vote_count: 900,
      release_dates: { results: [{ iso_3166_1: "DK", release_dates: [{ certification: "11" }] }] },
    });
    expect(movie).toMatchObject({
      tagline: "Run.", rating: { average: 8, votes: 900 }, certification: { code: "11", country: "DK" }, logo: null,
    });
  });
});

describe("URL input", () => {
  it("accepts only positive whole numbers as movie IDs", () => {
    expect(parseMovieId("550")).toBe(550);
    for (const bad of ["0", "-1", "abc", "1.5", "550abc", "", "0550"]) {
      expect(parseMovieId(bad)).toBeNull();
    }
  });

  it("falls back to page 1 for odd ?page values", () => {
    expect(parsePage("3")).toBe(3);
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("two")).toBe(1);
    expect(parsePage(["4", "5"])).toBe(4);
  });
});

describe("Genre pages of 24", () => {
  it("maps our pages onto TMDB pages of 20", () => {
    expect(tmdbPagesFor(1)).toEqual({ first: 1, last: 2, skip: 0 });
    expect(tmdbPagesFor(2)).toEqual({ first: 2, last: 3, skip: 4 });
    expect(tmdbPagesFor(5)).toEqual({ first: 5, last: 6, skip: 16 });
    // Page 6 starts at title 120 = exactly TMDB page 7, and needs one more.
    expect(tmdbPagesFor(6)).toEqual({ first: 7, last: 8, skip: 0 });
  });

  it("never asks TMDB for a page above 500", () => {
    expect(MAX_GENRE_PAGE).toBe(417);
    expect(tmdbPagesFor(MAX_GENRE_PAGE).last).toBe(MAX_DISCOVER_PAGE);
  });

  it("counts our pages from what TMDB lets us reach", () => {
    expect(sitePageCount(500, 20001)).toBe(417);
    expect(sitePageCount(3, 47)).toBe(2);
    expect(sitePageCount(0, 0)).toBe(0);
  });

  it("joins two TMDB pages into 24 titles without duplicates", () => {
    const make = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ id: from + i }));
    const pageA = { items: make(21, 40), page: 2, totalPages: 500, totalResults: 20001 };
    // Popularity shifted: title 40 also turns up at the start of the next page.
    const pageB = { items: [{ id: 40 }, ...make(41, 59)], page: 3, totalPages: 500, totalResults: 20001 };
    const joined = joinPages([pageA, pageB], 2);
    expect(joined.items.map((i) => i.id)).toEqual(make(25, 48).map((i) => i.id));
    expect(joined.totalPages).toBe(417);
    expect(joined.page).toBe(2);
  });
});

describe("Header search", () => {
  it("only sends sensible queries to TMDB", () => {
    expect(cleanQuery("  dune  ")).toBe("dune");
    expect(cleanQuery("game   of")).toBe("game of");
    expect(cleanQuery("a")).toBeNull();
    expect(cleanQuery("x".repeat(81))).toBeNull();
    expect(cleanQuery(null)).toBeNull();
  });

  it("keeps films and series, drops people and adult titles, and ranks for typing", () => {
    const raw = {
      page: 1,
      total_pages: 1,
      total_results: 5,
      results: [
        { id: 1, media_type: "movie", title: "Inter Nos", poster_path: "/a.jpg", popularity: 1 },
        { id: 2, media_type: "person", name: "Dune Person", popularity: 99 },
        { id: 3, media_type: "tv", name: "The Dune Show", poster_path: "/b.jpg", popularity: 5, first_air_date: "2020-01-01" },
        { id: 4, media_type: "movie", title: "Dune", poster_path: "/c.jpg", popularity: 50, release_date: "2021-09-15" },
        { id: 5, media_type: "movie", title: "Dune Adult", adult: true, popularity: 80 },
      ],
    };
    const hits = toSearchHits(raw, "dune");
    expect(hits.map((h) => h.id)).toEqual([4, 3, 1]);
    expect(hits[0]).toMatchObject({ kind: "movie", href: "/movie/4", year: "2021" });
    expect(hits[1]).toMatchObject({ kind: "tv", href: "/tv/3", title: "The Dune Show" });
  });
});
