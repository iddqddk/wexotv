import { type NextRequest } from "next/server";
import { searchTitles } from "@/lib/tmdb";
import { cleanQuery } from "@/lib/tmdb-mappers";

/**
 * GET /api/search?q=… for the header search field.
 *
 * The browser never talks to TMDB itself: this handler runs on the server,
 * where the token lives, and only returns the cleaned-up hits.
 */
export async function GET(request: NextRequest) {
  const query = cleanQuery(request.nextUrl.searchParams.get("q"));
  if (!query) return Response.json({ items: [] });

  const result = await searchTitles(query);
  if (!result.ok) return Response.json({ items: [], error: result.reason }, { status: 503 });

  return Response.json(
    { items: result.data },
    // Let the browser reuse an answer briefly when the same letters are typed again.
    { headers: { "Cache-Control": "private, max-age=300" } },
  );
}
