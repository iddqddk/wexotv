/**
 * Live check against TMDB (needs TMDB_READ_ACCESS_TOKEN in .env.local):
 *   npm run verify:tmdb
 *
 * 1. Every genre ID in lib/genres.ts exists in TMDB's official genre lists,
 *    with the name we expect (movie list and TV list are checked separately).
 * 2. Genres we mark "no TV match" really have no TV genre of that name.
 * 3. The discover page limit (page 500 works, page 501 is refused).
 * 4. One real movie can be fetched.
 *
 * The token is only sent to api.themoviedb.org and is never printed.
 * Runs on Node 22.18+, which can import the TypeScript genre file directly.
 */
import { GENRES } from "../lib/genres.ts";

const token = process.env.TMDB_READ_ACCESS_TOKEN;
if (!token) {
  console.error("TMDB_READ_ACCESS_TOKEN is missing. Put it in .env.local and run again.");
  process.exit(1);
}

async function get(path) {
  const response = await fetch(`https://api.themoviedb.org/3${path}`, {
    headers: { accept: "application/json", Authorization: `Bearer ${token}` },
  }).catch(() => {
    console.error("Could not reach TMDB.");
    process.exit(1);
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

let failures = 0;
const check = (ok, message) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${message}`);
  if (!ok) failures++;
};

const [movieList, tvList] = await Promise.all([
  get("/genre/movie/list?language=en"),
  get("/genre/tv/list?language=en"),
]);
check(movieList.status === 200 && tvList.status === 200, "genre lists fetched (HTTP 200)");

const movieGenres = new Map(movieList.body.genres.map((g) => [g.id, g.name]));
const tvGenres = new Map(tvList.body.genres.map((g) => [g.id, g.name]));
const tvNames = new Set(tvList.body.genres.map((g) => g.name.toLowerCase()));

for (const genre of GENRES) {
  check(
    movieGenres.get(genre.movieGenreId) === genre.name,
    `movie  ${genre.name} = ${genre.movieGenreId} (TMDB says "${movieGenres.get(genre.movieGenreId)}")`,
  );
  if (genre.tv) {
    check(
      tvGenres.get(genre.tv.genreId) === genre.tv.tmdbName,
      `tv     ${genre.name} -> ${genre.tv.genreId} "${genre.tv.tmdbName}" [${genre.tv.match}] (TMDB says "${tvGenres.get(genre.tv.genreId)}")`,
    );
  } else {
    check(!tvNames.has(genre.name.toLowerCase()), `tv     ${genre.name}: no TV genre of that name`);
  }
}
console.log("\nAll TMDB TV genres:", [...tvGenres.values()].join(", "));

const [page500, page501] = await Promise.all([
  get("/discover/movie?with_genres=18&page=500&include_adult=false"),
  get("/discover/movie?with_genres=18&page=501&include_adult=false"),
]);
check(page500.status === 200, `discover page 500 works (HTTP ${page500.status})`);
check(
  page501.status === 400,
  `discover page 501 is refused (HTTP ${page501.status}: ${page501.body?.status_message ?? ""})`,
);
console.log(`Drama total_results=${page500.body?.total_results} total_pages=${page500.body?.total_pages}`);
check(
  page500.body?.total_results <= 20001,
  `discover reports at most 20,001 results (Drama says ${page500.body?.total_results}); UI shows "Over 20.000"`,
);

const movie = await get("/movie/550?append_to_response=credits,videos");
check(movie.status === 200, `one real movie: "${movie.body?.title}" (${movie.body?.release_date})`);

const missing = await get("/movie/999999999");
check(missing.status === 404, `unknown movie id answers 404 (got ${missing.status})`);

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
