"use client";

import { useEffect } from "react";
import { glideScrollTo, prefersCalm, stopGlide } from "@/lib/glide-scroll";

/**
 * Links to a section on the page you're already on (Film → #genrer,
 * Serier → #serier, "Gå til filmene") glide there with an ease-in-out curve
 * instead of jumping. Links to another page are left to Next.js.
 *
 * Listens on window in the capture phase, so it runs before Next's <Link>
 * handler and can take over same-page jumps only. Renders nothing.
 */
export function SmoothAnchors() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href*='#']");
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target || prefersCalm()) return; // Let the browser/Next jump as usual.

      event.preventDefault();
      event.stopPropagation(); // Keep Next's <Link> from scrolling as well.

      // Respect the sticky header's room, the same as a normal anchor jump.
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      glideScrollTo(target.getBoundingClientRect().top + window.scrollY - offset);
      history.pushState(history.state, "", url.hash);
      // Keyboard and screen-reader users land in the section too.
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }

    // A wheel or touch from the visitor wins over the animation.
    window.addEventListener("click", onClick, true);
    window.addEventListener("wheel", stopGlide, { passive: true });
    window.addEventListener("touchstart", stopGlide, { passive: true });
    return () => {
      stopGlide();
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("wheel", stopGlide);
      window.removeEventListener("touchstart", stopGlide);
    };
  }, []);

  return null;
}
