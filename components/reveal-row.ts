import { isMotionStopped, subscribeToMotion } from "@/lib/motion-setting";

// Only animate rows entering from below. Cards already visible on Back stay put.
export function revealRow(row: HTMLElement) {
  if (!("IntersectionObserver" in window) || !row.animate) return;
  // A few pixels peeking below the fold should not use up the reveal.
  const threshold = 0.1;
  const rect = row.getBoundingClientRect();
  if (rect.top + rect.height * threshold < innerHeight) return;

  const animations: Animation[] = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function stop() {
    for (const animation of animations) animation.cancel();
  }

  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < threshold) return;
    observer.disconnect();
    if (isMotionStopped() || row.contains(document.activeElement)) return;

    const cards = Array.from(row.children).filter((card) => {
      const rect = card.getBoundingClientRect();
      return rect.right > 0 && rect.left < innerWidth;
    });
    cards.forEach((card, index) => {
      animations.push(card.animate(
        [{ transform: "translateY(28px)", opacity: 0.25 }, { transform: "none", opacity: 1 }],
        { duration: 410, delay: index * 55, easing: "cubic-bezier(.2,.7,.25,1)", fill: "backwards" },
      ));
    });
  }, { threshold });
  observer.observe(row);
  const unsubscribe = subscribeToMotion(stop);
  reduced.addEventListener("change", stop);
  row.addEventListener("focusin", stop);
  row.addEventListener("pointerdown", stop);
  return () => {
    observer.disconnect();
    unsubscribe();
    reduced.removeEventListener("change", stop);
    row.removeEventListener("focusin", stop);
    row.removeEventListener("pointerdown", stop);
    stop();
  };
}
