import { describe, expect, it } from "vitest";
import { GENRES, getGenreByMovieGenreId, getGenreBySlug } from "../lib/genres";

describe("Genre mapping", () => {
  it("has exactly the nine genres WEXO asked for, in order", () => {
    expect(GENRES.map((g) => g.name)).toEqual([
      "Action",
      "Comedy",
      "Thriller",
      "War",
      "Romance",
      "Drama",
      "Crime",
      "Documentary",
      "Horror",
    ]);
  });

  it("uses unique slugs and movie genre IDs", () => {
    expect(new Set(GENRES.map((g) => g.slug)).size).toBe(GENRES.length);
    expect(new Set(GENRES.map((g) => g.movieGenreId)).size).toBe(GENRES.length);
  });

  it("explains every genre that has no TV match", () => {
    for (const genre of GENRES.filter((g) => g.tv === null)) {
      expect(genre.tvNote, genre.name).toBeTruthy();
    }
  });

  it("labels umbrella TV genres honestly (their TMDB name differs from ours)", () => {
    for (const genre of GENRES) {
      if (genre.tv?.match === "umbrella") expect(genre.tv.tmdbName).not.toBe(genre.name);
      if (genre.tv?.match === "exact") expect(genre.tv.tmdbName).toBe(genre.name);
    }
  });

  it("looks genres up by slug and by TMDB id", () => {
    expect(getGenreBySlug("war")?.movieGenreId).toBe(10752);
    expect(getGenreBySlug("sci-fi")).toBeUndefined();
    expect(getGenreByMovieGenreId(27)?.slug).toBe("horror");
  });
});
