/**
 * Picks the posters for the moving lanes in the front-page hero.
 *
 * The front page already fetches one row of movies per genre, so the hero
 * reuses those answers instead of asking TMDB again. Taking one film from
 * each genre in turn (round robin) and dealing them out across the lanes
 * means every lane mixes genres, and no film appears twice.
 */

type WithPoster = { id: number; posterPath: string | null };

/** Fewer posters than this per lane would leave visible gaps, so the hero falls back to the collage. */
export const MIN_PER_LANE = 6;

export function pickHeroLanes(
  rows: WithPoster[][],
  laneCount = 3,
  perLane = 10,
): string[][] {
  const seen = new Set<number>();
  const posters: string[] = [];
  const longest = Math.max(0, ...rows.map((row) => row.length));

  for (let i = 0; i < longest && posters.length < laneCount * perLane; i++) {
    for (const row of rows) {
      const film = row[i];
      if (!film?.posterPath || seen.has(film.id)) continue;
      seen.add(film.id);
      posters.push(film.posterPath);
      if (posters.length === laneCount * perLane) break;
    }
  }

  const lanes: string[][] = Array.from({ length: laneCount }, () => []);
  posters.forEach((path, index) => lanes[index % laneCount].push(path));

  return lanes.every((lane) => lane.length >= MIN_PER_LANE) ? lanes : [];
}
