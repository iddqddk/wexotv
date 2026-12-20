/**
 * "Min liste": the rules, with no React and no browser in sight.
 *
 * We store the few fields the list page needs (id, title, poster, year), so
 * the list can render instantly from localStorage without asking TMDB again.
 * The data lives in this browser only: another browser or device has its own
 * (empty) list, and clearing site data removes it.
 */

export type SavedMovie = {
  /** Old entries have no kind and are always movies. */
  kind?: "movie" | "tv";
  id: number;
  title: string;
  posterPath: string | null;
  year: string | null;
};

/** Versioned key, so a future change of shape can ignore old data safely. */
export const STORAGE_KEY = "wexotv:my-list:v1";

export function hasMovie(list: readonly SavedMovie[], id: number, kind: SavedMovie["kind"] = "movie"): boolean {
  return list.some((movie) => movie.id === id && (movie.kind ?? "movie") === kind);
}

/** Adds a movie to the top of the list. Saving the same id twice is a no-op. */
export function addMovie(list: readonly SavedMovie[], movie: SavedMovie): SavedMovie[] {
  if (hasMovie(list, movie.id, movie.kind)) return [...list];
  return [movie, ...list];
}

export function removeMovie(list: readonly SavedMovie[], id: number, kind: SavedMovie["kind"] = "movie"): SavedMovie[] {
  return list.filter((movie) => movie.id !== id || (movie.kind ?? "movie") !== kind);
}

function isSavedMovie(value: unknown): value is SavedMovie {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (v.kind === undefined || v.kind === "movie" || v.kind === "tv") &&
    typeof v.id === "number" &&
    Number.isSafeInteger(v.id) &&
    v.id < 10_000_000_000 &&
    v.id > 0 &&
    typeof v.title === "string" &&
    v.title.trim().length > 0 &&
    (v.posterPath === null || typeof v.posterPath === "string") &&
    (v.year === null || typeof v.year === "string")
  );
}

/**
 * Turns whatever is in storage into a valid list. Broken JSON, wrong shapes
 * or duplicates (e.g. hand-edited storage) never crash the page; they are
 * dropped and the first copy of each id wins.
 */
export function parseList(raw: string | null): SavedMovie[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const result: SavedMovie[] = [];
  for (const item of parsed) {
    if (isSavedMovie(item) && !hasMovie(result, item.id, item.kind)) {
      result.push({ kind: item.kind, id: item.id, title: item.title, posterPath: item.posterPath, year: item.year });
    }
  }
  return result;
}

export function serializeList(list: readonly SavedMovie[]): string {
  return JSON.stringify(list);
}
