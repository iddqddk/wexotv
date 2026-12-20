"use client";

import { useEffect, useState } from "react";
import { glideScrollTo } from "@/lib/glide-scroll";
import styles from "./BackToTop.module.css";

/** Roughly one screen down before the button is worth showing. */
const SHOW_AFTER_PX = 600;

/**
 * Round "Til toppen" button in the bottom-right corner. Icon only, so the
 * name comes from aria-label. Hidden near the top of the page, and taken out
 * of the tab order while hidden. Scrolls smoothly unless the visitor asked
 * for less motion (system setting or the footer switch).
 */
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function update() {
      setVisible(window.scrollY > SHOW_AFTER_PX);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  function toTop() {
    // Same ease-in-out glide as the Film/Serier links (lib/glide-scroll.ts).
    glideScrollTo(0);
    // Keyboard users continue from the top too, not from the hidden button.
    document.getElementById("main")?.focus({ preventScroll: true });
  }

  return (
    <button
      type="button"
      className={styles.button}
      data-visible={visible || undefined}
      aria-label="Til toppen"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      onClick={toTop}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
