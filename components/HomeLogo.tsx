"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { INTRO_ATTR } from "@/lib/intro";
import { isMotionStopped } from "@/lib/motion-setting";
import styles from "./SiteHeader.module.css";

export function HomeLogo({ children }: { children: ReactNode }) {
  const link = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    const logo = link.current?.querySelector("img");
    const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (!logo || navigation?.type !== "navigate" || location.pathname !== "/" || location.hash) return;
    if (scrollY || isMotionStopped()) return;
    // The opening reel (IntroReel) already flies the logo into place.
    if (document.documentElement.hasAttribute(INTRO_ATTR)) {
      try {
        sessionStorage.setItem("wexotv:intro", "1");
      } catch {}
      return;
    }

    try {
      if (sessionStorage.getItem("wexotv:intro")) return;
      sessionStorage.setItem("wexotv:intro", "1");
    } catch {
      return; // Cannot guarantee once per tab.
    }

    // Animate the real image from the viewport centre back to its normal layout.
    const box = logo.getBoundingClientRect();
    logo.style.setProperty("--dx", `${innerWidth / 2 - box.left - box.width / 2}px`);
    logo.style.setProperty("--dy", `${innerHeight / 2 - box.top - box.height / 2}px`);
    logo.style.setProperty("--zoom", String(Math.min(4.5, (innerWidth * 0.7) / box.width)));
    logo.classList.add(styles.intro);
    const stop = () => logo.classList.remove(styles.intro);
    logo.addEventListener("animationend", stop, { once: true });
    logo.addEventListener("animationcancel", stop, { once: true });
  }, []);

  return (
    <Link ref={link} href="/" className={styles.home} aria-label="WEXOTV – forside">
      {children}
    </Link>
  );
}
