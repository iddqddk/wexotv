import { describe, expect, it } from "vitest";
import { addMovie, hasMovie, parseList, removeMovie, serializeList, type SavedMovie } from "../lib/my-list";

const dune: SavedMovie = { id: 438631, title: "Dune", posterPath: "/d5NXSklXo0qyIYkgV94XAgMIckC.jpg", year: "2021" };
const heat: SavedMovie = { id: 949, title: "Heat", posterPath: null, year: "1995" };

describe("Min liste rules", () => {
  it("keeps a legacy movie and series with the same TMDB ID separate", () => {
    const show = { ...dune, kind: "tv" as const, title: "Series" };
    const list = parseList(serializeList(addMovie([dune], show)));
    expect(list).toHaveLength(2);
    expect(hasMovie(list, dune.id, "tv")).toBe(true);
    expect(removeMovie(list, dune.id, "tv")).toEqual([dune]);
    expect(removeMovie(list, dune.id)).toEqual([show]);
  });

  it("adds a movie to the top of the list", () => {
    expect(addMovie([heat], dune)).toEqual([dune, heat]);
  });

  it("never stores the same movie twice", () => {
    const once = addMovie([], dune);
    const twice = addMovie(once, { ...dune, title: "Dune (again)" });
    expect(twice).toHaveLength(1);
    expect(twice[0].title).toBe("Dune");
  });

  it("removes only the chosen movie", () => {
    expect(removeMovie([dune, heat], dune.id)).toEqual([heat]);
  });

  it("removing a movie that is not saved changes nothing", () => {
    expect(removeMovie([heat], 123)).toEqual([heat]);
  });

  it("does not mutate the list it was given", () => {
    const original = [heat];
    addMovie(original, dune);
    removeMovie(original, heat.id);
    expect(original).toEqual([heat]);
  });

  it("knows whether a movie is saved", () => {
    expect(hasMovie([dune], dune.id)).toBe(true);
    expect(hasMovie([dune], heat.id)).toBe(false);
  });
});

describe("Reading Min liste from storage", () => {
  it("survives a save/reload round trip", () => {
    const stored = serializeList([dune, heat]);
    expect(parseList(stored)).toEqual([dune, heat]);
  });

  it("treats missing or broken storage as an empty list", () => {
    expect(parseList(null)).toEqual([]);
    expect(parseList("")).toEqual([]);
    expect(parseList("{not json")).toEqual([]);
    expect(parseList('{"id":1}')).toEqual([]);
  });

  it("drops invalid items and duplicates from hand-edited storage", () => {
    const raw = JSON.stringify([
      dune,
      { ...dune, title: "Duplicate" },
      { ...dune, id: 11_000_000_000 },
      { ...dune, id: 20, title: " " },
      { id: "7", title: "Wrong id type", posterPath: null, year: null },
      { id: -1, title: "Negative id", posterPath: null, year: null },
      { id: 5, title: "No poster field" },
      heat,
    ]);
    expect(parseList(raw)).toEqual([dune, heat]);
  });
});
