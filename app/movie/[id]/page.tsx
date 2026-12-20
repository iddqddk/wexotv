import { TitleDetails } from "@/components/TitleDetails";
import { titleMetadata } from "@/lib/seo";

/**
 * The page with everything about one movie: /movie/[id], where [id] is TMDB's id.
 * The page itself lives in components/TitleDetails.tsx, shared by films and series;
 * this route only passes the id and the kind on, and gives the page its own title,
 * description and share card (lib/seo.ts).
 */

export async function generateMetadata({ params }: PageProps<"/movie/[id]">) {
  const { id } = await params;
  return titleMetadata(id, "movie");
}

export default async function Page({ params }: PageProps<"/movie/[id]">) {
  const { id } = await params;
  return <TitleDetails id={id} kind="movie" />;
}
