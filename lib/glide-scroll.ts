/** Short hops stay quick, long ones get more time, so the speed feels even. */
const MIN_MS = 550;
const MAX_MS = 1300;

let frame = 0;

/** Slow start, slow finish. */
export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** True when the visitor asked for less motion (system setting or the footer switch). */
export function prefersCalm() {
  return (
    document.documentElement.hasAttribute("data-stop-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Stops a glide in progress, e.g. when the visitor scrolls themselves. */
export function stopGlide() {
  cancelAnimationFrame(frame);
}

/**
 * Scrolls the window to `y` with an ease-in-out curve. Jumps straight there
 * when the visitor asked for less motion.
 */
export function glideScrollTo(y: number) {
  const root = document.documentElement;
  const to = Math.min(root.scrollHeight - window.innerHeight, Math.max(0, y));
  stopGlide();
  if (prefersCalm()) {
    window.scrollTo(0, to);
    return;
  }
  const from = window.scrollY;
  const distance = to - from;
  const duration = Math.min(MAX_MS, Math.max(MIN_MS, Math.abs(distance) * 0.45));
  const start = performance.now();
  function step(now: number) {
    const t = Math.min(1, (now - start) / duration);
    window.scrollTo(0, from + distance * easeInOutCubic(t));
    if (t < 1) frame = requestAnimationFrame(step);
  }
  frame = requestAnimationFrame(step);
}
