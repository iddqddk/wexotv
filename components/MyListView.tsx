"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { SavedMovie } from "@/lib/my-list";
import { useMyList } from "@/lib/use-my-list";
import { MovieCard } from "./MovieCard";
import styles from "./MyListView.module.css";

/**
 * The films and series on "Min liste" (the task's wishlist), each with title and
 * poster, linking to its own page, and a button to remove it. Removing updates
 * the list at once, without a reload (the optional extra), through the shared
 * hook in lib/use-my-list.ts, which also keeps other open tabs in step.
 */
export function MyListView() {
  const { list, ready, blocked, remove } = useMyList();
  const [failed, setFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  // Keep the user's place when the focused card disappears.
  const regionRef = useRef<HTMLDivElement>(null);

  // After a removal the clicked card is gone, so focus moves to the next card's
  // button (or the list itself), and a screen reader hears what was removed.
  function handleRemove(movie: SavedMovie, button: HTMLButtonElement) {
    const item = button.closest("li");
    const neighbor = item?.nextElementSibling ?? item?.previousElementSibling;
    const success = remove(movie);
    setFailed(!success);
    if (!success) return;
    setAnnouncement(`${movie.title} er fjernet fra Min liste`);
    const target = neighbor?.querySelector("button") ?? regionRef.current;
    target?.focus({ preventScroll: true });
  }

  // Server render / hydration: we can't know the list yet, so show nothing
  // rather than flashing "your list is empty".
  if (blocked) return <p role="alert">Browseren har blokeret adgang til Min liste.</p>;
  if (!ready) {
    return <p className={styles.muted}>Henter din liste…</p>;
  }

  return (
    <div ref={regionRef} tabIndex={-1} className={styles.region} aria-label="Gemte titler">
      {failed && <p role="alert">Titlen kunne ikke fjernes. Tjek browserens tilladelser.</p>}
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>

      {list.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>Din liste er tom.</p>
          <p className={styles.muted}>
            Tryk på “Gem på Min liste” på en film eller serie, så samles de her.
          </p>
          <Link href="/#genrer" prefetch={true} className={styles.cta}>
            Find en film eller serie
          </Link>
        </div>
      ) : (
        <ul className={styles.grid}>
          {list.map((movie) => (
            <li key={`${movie.kind ?? "movie"}-${movie.id}`} className={styles.item}>
              <MovieCard
                title={movie.title}
                year={movie.year}
                posterPath={movie.posterPath}
                href={`/${movie.kind ?? "movie"}/${movie.id}`}
                badge={movie.kind === "tv" ? "Serie" : undefined}
                sizes="(min-width: 1200px) 200px, (min-width: 700px) 22vw, 45vw"
              />
              <button
                type="button"
                className={styles.remove}
                onClick={(event) => handleRemove(movie, event.currentTarget)}
                title="Fjern fra Min liste"
                aria-label={`Fjern ${movie.title} fra Min liste`}
              >
                <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
