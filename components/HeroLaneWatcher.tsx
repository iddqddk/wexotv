"use client";

import { useEffect, useRef } from "react";

/**
 * Pauses the hero's poster lanes while the hero is scrolled out of view, so
 * they never use the GPU behind the genre rows. Renders nothing visible:
 * it only marks its <section> with data-offscreen, and the CSS does the rest.
 */
export function HeroLaneWatcher() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const hero = marker.current?.closest("section");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => {
      hero.toggleAttribute("data-offscreen", !entry.isIntersecting);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return <span ref={marker} hidden />;
}
