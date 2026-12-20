"use client";

import { toggleTheme } from "@/lib/theme";
import styles from "./ThemeButton.module.css";

/**
 * Switches between the light theme (the default) and the dark one; the choice is
 * remembered in the browser (lib/theme.ts). Both icons are always in the markup and
 * CSS shows the one that fits, so the button is right from the very first paint,
 * before React has run.
 */
export function ThemeButton() {
  return (
    <button type="button" className={styles.theme} onClick={toggleTheme}>
      <span className={styles.sun}>
        <span className="visually-hidden">Skift til lyst tema</span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
      </span>
      <span className={styles.moon}>
        <span className="visually-hidden">Skift til mørkt tema</span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z" />
          <path d="M17 3v6m-3-3h6" strokeLinecap="round" />
        </svg>
      </span>
    </button>
  );
}
