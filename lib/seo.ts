import type { Metadata } from "next";
import { shortDescription } from "./format";
import { tmdbImageUrl } from "./images";
import { getMovieDetails, getShowDetails } from "./tmdb";
import { parseMovieId } from "./tmdb-mappers";

/**
 * Title, description, canonical link and share card for a movie or series page.
 * The TMDB call is the same cached one the page itself makes, so it costs nothing extra.
 */
export async function titleMetadata(id: string, kind: "movie" | "tv"): Promise<Metadata> {
  const missing = { title: kind === "tv" ? "Serie ikke fundet" : "Film ikke fundet" };
  const titleId = parseMovieId(id);
  if (titleId === null) return missing;

  const result = await (kind === "tv" ? getShowDetails(titleId) : getMovieDetails(titleId));
  if (!result.ok) return result.reason === "not_found" ? missing : {};

  const item = result.data;
  const title = item.year ? `${item.title} (${item.year})` : item.title;
  const description = item.overview
    ? shortDescription(item.overview)
    : `${item.title} på WEXOTV: medvirkende, trailer og lignende titler.`;
  const image = tmdbImageUrl(item.backdropPath, "w1280") ?? tmdbImageUrl(item.posterPath, "w500");
  const path = `/${kind}/${titleId}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: kind === "tv" ? "video.tv_show" : "video.movie",
      title,
      description,
      url: path,
      ...(image && { images: [{ url: image, alt: item.title }] }),
    },
  };
}
