import Link from "next/link";

/** Shown for unknown URLs, unknown genres and movie IDs that TMDB doesn't know. */
export default function NotFound() {
  return (
    <div className="page" style={{ paddingBlock: "4rem", display: "grid", gap: "1rem", justifyItems: "start" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(3rem, 10vw, 6rem)", lineHeight: 0.9 }}>
        Siden er ikke fundet
      </h1>
      <p style={{ color: "var(--text-muted)", maxWidth: "50ch" }}>
        Adressen peger ikke på en film, serie eller genre, vi kender. Måske er linket forkert, eller titlen
        er fjernet fra TMDB.
      </p>
      <Link href="/#genrer">Gå til genrerne</Link>
    </div>
  );
}
