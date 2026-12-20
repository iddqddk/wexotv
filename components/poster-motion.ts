import { isMotionStopped } from "../lib/motion-setting";
import type { MouseEvent } from "react";

let origin: {
  path: string;
  rect: DOMRect;
  src: string;
  preview: HTMLElement;
  timer: number;
  neighbour?: HTMLAnchorElement;
  /** Stops listening for the visitor scrolling away while the page loads. */
  unwatch: () => void;
  /** The arriving page has taken the poster and will land it on its next frame. */
  claimed?: boolean;
} | null = null;

// Keep the previous cards when following recommendations several films deep.
// Only observe Back. The browser and Next still own navigation and scrolling.
const returnCards: { page: string; href: string; row?: string }[] = [];

// Only go back for a title reached through a card in this document.
// A direct link should take the visitor to our own front page.
export function cameFromCard() {
  return returnCards.at(-1)?.href === location.href;
}

function rememberFocus(link: HTMLAnchorElement) {
  returnCards.push({ page: location.href, href: link.href, row: link.closest("ul")?.id });
  if (returnCards.length > 40) returnCards.shift();
  window.addEventListener("popstate", restoreFocus);
}

function restoreFocus() {
  clearPreview();
  const index = returnCards.findLastIndex((card) => card.page === location.href);
  if (index < 0) return;
  const [previous] = returnCards.splice(index);
  if (!returnCards.length) window.removeEventListener("popstate", restoreFocus);

  requestAnimationFrame(() => {
    if (location.href !== previous.page || document.activeElement !== document.body) return;
    const cards = document.querySelectorAll<HTMLAnchorElement>('main a[href^="/movie/"], main a[href^="/tv/"]');
    const card = Array.from(cards).find((a) =>
      a.href === previous.href && a.closest("ul")?.id === previous.row && a.getClientRects().length > 0
    );
    card?.focus({ preventScroll: true });
  });
}

function clearPreview() {
  if (!origin) return;
  clearTimeout(origin.timer);
  origin.unwatch();
  origin.preview.remove();
  if (origin.neighbour) origin.neighbour.style.visibility = "";
  origin = null;
}

export function rememberPoster(event: MouseEvent<HTMLAnchorElement>, destination?: DOMRect) {
  clearPreview();
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  rememberFocus(event.currentTarget);
  const reduced = isMotionStopped();
  if (reduced && !destination) return;

  const link = event.currentTarget;
  const image = link.querySelector("img");
  if (!image?.naturalWidth) return;
  const rect = image.getBoundingClientRect();
  // After a swipe, a tappable poster can still straddle the screen edge.
  const visibleWidth = Math.min(innerWidth, rect.right) - Math.max(0, rect.left);
  if (!rect.width || visibleWidth < rect.width / 3 || rect.bottom <= 0 || rect.top >= innerHeight) return;
  // Keep the loaded pixels in the viewport across the route's loading boundary.
  // This layer never captures clicks, changes focus or holds up the router.
  const preview = document.createElement("div");
  const src = image.currentSrc;
  Object.assign(preview.style, {
    // Above the header and page content, like the flying poster it hands over to.
    position: "fixed", zIndex: "30", pointerEvents: "none",
    top: `${rect.top}px`, left: `${rect.left}px`,
    width: `${rect.width}px`, height: `${rect.height}px`,
    borderRadius: "var(--radius-poster)", background: `center / cover url("${src}")`,
  });
  document.body.append(preview);
  if (destination && preview.animate) {
    // Settle as soon as the user commits. Next can load the title in parallel.
    link.style.visibility = "hidden";
    preview.style.transformOrigin = "top left";
    preview.style.transform = posterTransform(rect, destination);
    if (!reduced) {
      preview.animate([{ transform: "none" }, { transform: preview.style.transform }], {
        duration: 300, easing: "cubic-bezier(.2,.7,.25,1)",
      });
    }
  }
  // Keep the poster while the route is actually loading, however long that takes
  // (up to a deadline). A cold first click, before anything is cached or prefetched,
  // can take well over a second; giving up early meant no flight on that first click.
  const deadline = performance.now() + 10000;
  function expire() {
    if (origin?.preview !== preview) return;
    // The new page has taken over. Right after a cold load its next frame can be
    // a second away while the browser is busy; clearing now would cancel the flight.
    if (origin.claimed && performance.now() < deadline) {
      origin.timer = window.setTimeout(expire, 500);
      return;
    }
    if (performance.now() < deadline) {
      const loading = document.querySelector<HTMLElement>('main > [aria-busy="true"]');
      // Next may keep the outgoing route visible until the loading shell arrives.
      if (link.offsetWidth || (location.pathname === link.pathname && loading?.offsetWidth)) {
        origin.timer = window.setTimeout(expire, 500);
        return;
      }
    }
    clearPreview();
  }
  // The poster is pinned to the screen. If the visitor scrolls while a slow page
  // loads, it would no longer sit on its card, so let it go instead.
  const letGo = () => {
    if (origin?.preview === preview) clearPreview();
  };
  window.addEventListener("wheel", letGo, { passive: true });
  window.addEventListener("touchmove", letGo, { passive: true });
  origin = {
    preview,
    unwatch: () => {
      window.removeEventListener("wheel", letGo);
      window.removeEventListener("touchmove", letGo);
    },
    path: link.pathname,
    rect,
    src,
    neighbour: destination ? link : undefined,
    timer: window.setTimeout(expire, 700),
  };
}

function posterTransform(from: DOMRect, to: DOMRect) {
  return `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
}

// The router owns navigation and scroll. Only animate a quick, matching arrival.
// Reuse the loaded thumbnail so the larger poster never holds up navigation.
export function arriveAtPoster(frame: HTMLDivElement | null) {
  // React detaches the old ref with null. Leave the incoming preview intact.
  if (!frame) return;

  const from = origin;
  if (!from) return;
  // On a slow first load Next can show the new page a frame before it updates the
  // address bar. Hide the poster for that frame and check again, instead of giving
  // up on the flight (which is what made the very first click land without it).
  if (from.path !== location.pathname) {
    frame.style.visibility = "hidden";
    let landing: (() => void) | undefined;
    const wait = requestAnimationFrame(() => {
      frame.style.visibility = "";
      if (origin === from && from.path === location.pathname) landing = arriveAtPoster(frame);
    });
    return () => {
      cancelAnimationFrame(wait);
      landing?.();
      frame.style.visibility = "";
    };
  }
  // Keep the loaded card under the full-size image until it paints.
  // Both use the same 2:3 frame and centre crop, even on a slow connection.
  frame.style.backgroundImage = `url("${from.src}")`;
  if (!frame.animate || isMotionStopped()) {
    clearPreview();
    return;
  }
  frame.style.visibility = "hidden";
  from.claimed = true;
  const request = requestAnimationFrame(() => {
    frame.style.visibility = "";
    if (origin !== from) return;
    const start = from.neighbour ? from.preview.getBoundingClientRect() : from.rect;
    clearPreview();
    const target = frame.getBoundingClientRect();
    // A short landscape viewport may show only a sliver of the destination.
    const visible = Math.min(innerHeight, target.bottom) - Math.max(0, target.top);
    if (!target.width || visible < target.height / 3) return;
    if (from.neighbour && Math.abs(start.left - target.left) < 1 &&
        Math.abs(start.top - target.top) < 1 && Math.abs(start.width - target.width) < 1) return;
    // While it flies, the poster sits above everything else on the page
    // (title, facts, backdrop, header), never sliding in under the text.
    frame.style.zIndex = "30";
    const timing = from.neighbour
      ? { duration: 220, easing: "ease-out" }
      : { duration: 460, easing: "cubic-bezier(.42,0,.2,1)" };
    const flight = frame.animate(
      [
        { transform: posterTransform(target, start) },
        { transform: "none" },
      ],
      timing,
    );
    const land = () => (frame.style.zIndex = "");
    if (flight) {
      flight.onfinish = land;
      flight.oncancel = land;
    } else land();
  });
  return () => {
    cancelAnimationFrame(request);
    frame.style.visibility = "";
    // Unmounted before landing (also React's dev double-mount): hand the poster
    // back to the timer, which clears it unless a fresh mount claims it again.
    from.claimed = false;
  };
}
