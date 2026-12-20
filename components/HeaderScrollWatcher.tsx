"use client";

import { useEffect, useRef } from "react";

/** Scroll this far before the header switches to its compact look. */
const COMPACT_AFTER_PX = 24;

/**
 * Marks the site header with data-compact once the page is scrolled, so the
 * CSS can shrink the logo and padding. Renders nothing visible. One passive
 * scroll listener, and the attribute only changes when crossing the threshold.
 */
export function HeaderScrollWatcher() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = marker.current?.closest("header");
    if (!header) return;
    let compact: boolean | null = null;
    function update() {
      const next = window.scrollY > COMPACT_AFTER_PX;
      if (next === compact) return;
      compact = next;
      header!.toggleAttribute("data-compact", next);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return <span ref={marker} hidden />;
}
