import { describe, expect, it } from "vitest";
import { MIN_PER_LANE, pickHeroLanes } from "../lib/hero-posters";

/** A genre row of `count` films with ids starting at `from`. */
function row(from: number, count: number) {
  return Array.from({ length: count }, (_, i) => ({ id: from + i, posterPath: `/p${from + i}.jpg` }));
}

describe("pickHeroLanes", () => {
  it("fills three lanes of ten from the genre rows", () => {
    const lanes = pickHeroLanes([row(100, 12), row(200, 12), row(300, 12)]);
    expect(lanes).toHaveLength(3);
    expect(lanes.every((lane) => lane.length === 10)).toBe(true);
  });

  it("fills five lanes when asked, still without repeats", () => {
    const rows = [100, 200, 300, 400, 500, 600].map((from) => row(from, 12));
    const lanes = pickHeroLanes(rows, 5);
    expect(lanes).toHaveLength(5);
    expect(lanes.every((lane) => lane.length === 10)).toBe(true);
    expect(new Set(lanes.flat()).size).toBe(50);
  });

  it("mixes genres inside each lane", () => {
    const lanes = pickHeroLanes([row(100, 12), row(200, 12), row(300, 12), row(400, 12)]);
    const genresInFirstLane = new Set(lanes[0].map((path) => path.slice(2, 3)));
    expect(genresInFirstLane.size).toBeGreaterThan(1);
  });

  it("never shows the same film twice, even if it is in two genres", () => {
    const shared = { id: 1, posterPath: "/shared.jpg" };
    const lanes = pickHeroLanes([[shared, ...row(100, 11)], [shared, ...row(200, 11)], row(300, 12)]);
    const all = lanes.flat();
    expect(all.filter((path) => path === "/shared.jpg")).toHaveLength(1);
    expect(new Set(all).size).toBe(all.length);
  });

  it("skips films without a poster", () => {
    const rows = [row(100, 12), row(200, 12), [{ id: 999, posterPath: null }, ...row(300, 12)]];
    expect(pickHeroLanes(rows).flat()).not.toContain(null);
  });

  it("returns no lanes when there are too few posters, so the collage is shown instead", () => {
    expect(pickHeroLanes([row(100, 3 * MIN_PER_LANE - 1)])).toEqual([]);
    expect(pickHeroLanes([])).toEqual([]);
  });
});
