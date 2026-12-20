import { describe, expect, it } from "vitest";
import { hitForEnter, searchView, type SearchAnswer } from "../lib/search-view";
import type { SearchHit } from "../lib/tmdb-mappers";

const dune: SearchHit = {
  id: 1170608,
  kind: "movie",
  href: "/movie/1170608",
  title: "Dune: Part Three",
  year: "2026",
  posterPath: "/dune.jpg",
  rating: null,
};

const duneAnswer: SearchAnswer = { key: "dune", hits: [dune] };

describe("Header search: Enter", () => {
  it("opens the first hit once the answer to the current query is in", () => {
    expect(hitForEnter(searchView("Dune ", duneAnswer))).toBe(dune);
  });

  // Regression: typing a new query and pressing Enter before its answer
  // arrived opened the first hit of the previous query.
  it("never opens a hit from an earlier query while the new one is on its way", () => {
    const view = searchView("alien", duneAnswer);
    expect(view).toEqual({ status: "loading", hits: [dune] }); // old hits stay visible…
    expect(hitForEnter(view)).toBeUndefined(); // …but Enter does not open them
  });

  it("opens nothing for an empty answer, an error or a too-short query", () => {
    expect(hitForEnter(searchView("zzz", { key: "zzz", hits: [] }))).toBeUndefined();
    expect(hitForEnter(searchView("dune", { key: "dune", error: true }))).toBeUndefined();
    expect(hitForEnter(searchView("d", duneAnswer))).toBeUndefined();
  });
});
