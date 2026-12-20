"use client";

import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { tmdbImageUrl } from "@/lib/images";
import { isMotionStopped } from "@/lib/motion-setting";
import { rememberPoster } from "./poster-motion";
import styles from "./PosterCarousel.module.css";

export type Neighbour = { href: string; title: string; posterPath: string | null };

type Props = {
  /** The title's own poster. */
  children: ReactNode;
  prev?: Neighbour | null;
  next?: Neighbour | null;
  /** The genre the neighbours come from, e.g. "Action". */
  label?: string;
};

/** Below this width the poster is centred and the neighbours peek in at the sides. */
const MOBILE = "(max-width: 699px)";
/** How far a finger must travel sideways before it counts as a swipe to the next title. */
const SWIPE_PX = 60;

/**
 * On phones: the poster sits centred with the previous and next title in the
 * same genre peeking out behind it, like an app's carousel. Tap a side poster
 * or swipe to change title. The neighbour then flies to the centre with the
 * same poster motion the rows use (poster-motion.ts).
 *
 * On larger screens only the poster is shown; the side posters are hidden.
 * Every side poster is an ordinary link, so keyboard and screen reader users
 * get the same "previous/next" choice without swiping.
 */
export function PosterCarousel({ children, prev, next, label }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<HTMLAnchorElement>(null);
  const nextRef = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    return enableSwipe(stage, prevRef, nextRef);
  }, []);

  return (
    <div ref={stageRef} className={styles.stage}>
      {prev && <Peek ref={prevRef} side="prev" neighbour={prev} label={label} />}
      <div className={styles.current}>{children}</div>
      {next && <Peek ref={nextRef} side="next" neighbour={next} label={label} />}
      {label && (prev || next) && (
        <p className={styles.hint} aria-hidden="true">
          Stryg for mere i {label}
        </p>
      )}
    </div>
  );
}

function Peek({
  ref,
  side,
  neighbour,
  label,
}: {
  ref: React.Ref<HTMLAnchorElement>;
  side: "prev" | "next";
  neighbour: Neighbour;
  label?: string;
}) {
  const src = tmdbImageUrl(neighbour.posterPath, "w342");
  const word = side === "prev" ? "Forrige" : "Næste";
  return (
    <Link
      ref={ref}
      href={neighbour.href}
      onClick={(event) => {
        const stage = event.currentTarget.parentElement;
        const center = stage?.querySelector<HTMLElement>(`.${styles.current}`);
        if (!stage || !center) return;
        const box = stage.getBoundingClientRect();
        // Measure the resting position, independent of the current finger offset.
        rememberPoster(event, new DOMRect(
          box.left + (box.width - center.offsetWidth) / 2, box.top, center.offsetWidth, center.offsetHeight,
        ));
      }}
      className={`${styles.peek} ${styles[side]}`}
      aria-label={`${word}${label ? ` i ${label}` : ""}: ${neighbour.title}`}
    >
      {src ? (
        <Image src={src} alt="" width={342} height={513} sizes="150px" className={styles.peekImage} />
      ) : (
        <span className={styles.peekTitle}>{neighbour.title}</span>
      )}
      <span className={styles.chevron} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" focusable="false">
          <path
            d={side === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Link>
  );
}

/**
 * The stage follows the finger sideways (vertical scrolling is left to the
 * browser via touch-action: pan-y). Released far enough, it "clicks" the side
 * poster the finger pulled in, so navigation and the fly-in animation are the
 * same as for a tap. Otherwise it springs back.
 */
function enableSwipe(
  stage: HTMLDivElement,
  prevRef: React.RefObject<HTMLAnchorElement | null>,
  nextRef: React.RefObject<HTMLAnchorElement | null>,
): () => void {
  let start: { x: number; y: number; id: number } | null = null;
  let dragging = false;
  let dx = 0;
  let pullDistance = 1;
  let swallowClick = false;

  function reset() {
    start = null;
    dragging = false;
    stage.removeAttribute("data-dragging");
    stage.style.removeProperty("--drag");
    stage.style.removeProperty("--pull");
    stage.removeAttribute("data-side");
  }

  function onDown(event: PointerEvent) {
    if (!matchMedia(MOBILE).matches || (event.pointerType === "mouse" && event.button !== 0)) return;
    swallowClick = false;
    start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    dx = 0;
    // The side poster starts just under half a stage away from the centre.
    pullDistance = Math.max(1, stage.clientWidth * 0.45);
  }

  function onMove(event: PointerEvent) {
    if (!start || event.pointerId !== start.id) return;
    dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dragging) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return reset(); // a scroll
      if (Math.abs(dx) < 10) return;
      dragging = true;
      stage.setAttribute("data-dragging", "");
      stage.setPointerCapture(event.pointerId);
    }
    // Nothing to pull in on this side: resist, like the end of a list.
    const target = dx < 0 ? nextRef.current : prevRef.current;
    if (isMotionStopped()) return;
    stage.style.setProperty("--drag", `${target ? dx : dx / 4}px`);
    if (target) {
      stage.dataset.side = dx < 0 ? "next" : "prev";
      stage.style.setProperty("--pull", String(Math.min(1, Math.abs(dx) / pullDistance)));
    }
  }

  function onUp() {
    if (!start) return;
    const wasDragging = dragging;
    const target = dx <= -SWIPE_PX ? nextRef.current : dx >= SWIPE_PX ? prevRef.current : null;
    stage.removeAttribute("data-dragging");
    start = null;
    dragging = false;
    if (!wasDragging) return;
    swallowClick = true;
    if (target) {
      // Same path as a tap: rememberPoster records where the side poster is now.
      target.click();
      return;
    }
    reset();
  }

  // The pointerup of a swipe is followed by a click on whatever is under the finger.
  function onClick(event: MouseEvent) {
    if (!swallowClick || !event.isTrusted) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  window.addEventListener("resize", reset);
  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", reset);
  stage.addEventListener("click", onClick, true);
  return () => {
    // Next can retain this DOM on Back. Discard the previous gesture before it is hidden.
    reset();
    window.removeEventListener("resize", reset);
    stage.removeEventListener("pointerdown", onDown);
    stage.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerup", onUp);
    stage.removeEventListener("pointercancel", reset);
    stage.removeEventListener("click", onClick, true);
  };
}
