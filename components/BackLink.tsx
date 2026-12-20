"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cameFromCard } from "./poster-motion";
import styles from "./TitleDetails.module.css";

/**
 * The back arrow on a film or series page. After clicking a poster on this site it
 * goes back in the browser's history, so you land where you were (the same row,
 * scroll position and page). Arriving from elsewhere (a shared link, a search
 * engine), there is nothing of ours to go back to, so it leads to the front page.
 */
export function BackLink() {
  const router = useRouter();

  return (
    <Link
      href="/"
      className={styles.back}
      aria-label="Tilbage"
      title="Tilbage"
      onNavigate={(event) => {
        if (!cameFromCard()) return;
        event.preventDefault();
        router.back();
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 12H4m7-7-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}
