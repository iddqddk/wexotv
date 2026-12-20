import type { SearchHit } from "./tmdb-mappers";

/** Shortest query the header search sends to /api/search (cleanQuery agrees). */
export const MIN_QUERY_LENGTH = 2;

/** The latest answer from /api/search, tagged with the (lower-case) query it belongs to. */
export type SearchAnswer = { key: string; hits: SearchHit[] } | { key: string; error: true };

export type SearchView =
  | { status: "idle" }
  | { status: "loading"; hits: SearchHit[] }
  | { status: "done"; hits: SearchHit[] }
  | { status: "error" };

/**
 * What the search window shows for what is typed now and the latest answer.
 * While a new answer is on its way, the previous hits stay on screen
 * ("loading") instead of flashing empty.
 */
export function searchView(query: string, answer: SearchAnswer | null): SearchView {
  const trimmed = query.trim();
  if (trimmed.length < MIN_QUERY_LENGTH) return { status: "idle" };
  const key = trimmed.toLowerCase();
  if (answer?.key === key) return "error" in answer ? { status: "error" } : { status: "done", hits: answer.hits };
  return { status: "loading", hits: answer && "hits" in answer ? answer.hits : [] };
}

/**
 * The hit Enter may open. Only an answer to what is typed now counts:
 * the hits still on screen from an earlier query never do.
 */
export function hitForEnter(view: SearchView): SearchHit | undefined {
  return view.status === "done" ? view.hits[0] : undefined;
}
