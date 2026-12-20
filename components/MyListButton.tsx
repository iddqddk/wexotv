"use client";

import { useState } from "react";
import type { SavedMovie } from "@/lib/my-list";
import { useMyList } from "@/lib/use-my-list";
import styles from "./MyListButton.module.css";

/**
 * Save / remove toggle for one movie. aria-pressed tells screen readers it is
 * a toggle; the live region announces the result of a click (and only then).
 */
export function MyListButton({ movie }: { movie: SavedMovie }) {
  const { isSaved, save, remove, ready } = useMyList();
  const [announcement, setAnnouncement] = useState("");
  const [failed, setFailed] = useState(false);
  const saved = isSaved(movie);

  function toggle() {
    const success = saved ? remove(movie) : save(movie);
    setFailed(!success);
    if (!success) {
      setAnnouncement("");
      return;
    }
    if (saved) {
      setAnnouncement(`${movie.title} er fjernet fra Min liste`);
    } else {
      setAnnouncement(`${movie.title} er gemt på Min liste`);
    }
  }

  return (
    <>
      <button
        type="button"
        className={saved ? `${styles.button} ${styles.saved}` : styles.button}
        aria-pressed={saved}
        // Until storage is read we don't know the true state; avoid a wrong first click.
        disabled={!ready}
        onClick={toggle}
      >
        <span aria-hidden="true" className={styles.icon}>
          {saved ? "✓" : "+"}
        </span>
        {saved ? "På Min liste" : "Gem på Min liste"}
      </button>
      {failed && <span role="alert">Kunne ikke ændre Min liste. Tjek browserens lagerplads og tilladelser.</span>}
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>
    </>
  );
}
