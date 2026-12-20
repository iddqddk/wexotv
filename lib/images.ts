/**
 * TMDB only returns a file path such as "/abc123.jpg". The full URL is
 * base + size + path (https://developer.themoviedb.org/docs/image-basics).
 * Returning null for a missing path lets every caller show the same fallback.
 */
const IMAGE_BASE = "https://image.tmdb.org/t/p";

export type PosterSize = "w185" | "w342" | "w500";
export type BackdropSize = "w780" | "w1280";
export type ProfileSize = "w185";

export function tmdbImageUrl(
  path: string | null | undefined,
  size: PosterSize | BackdropSize | ProfileSize,
): string | null {
  if (!path) return null;
  return `${IMAGE_BASE}/${size}${path}`;
}
