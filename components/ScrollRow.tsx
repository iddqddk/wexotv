"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { prefersCalm } from "@/lib/glide-scroll";
import { revealRow } from "./reveal-row";
import styles from "./GenreRow.module.css";

type Props = {
  /** Used for the track id and the arrow labels, e.g. "Forrige i Action". */
  id: string;
  heading: string;
  noun?: "film" | "person" | "serie";
  titleGroup: ReactNode;
  seeAll?: ReactNode;
  /** The <li> cards. */
  children: ReactNode;
};

/** Pixels of slack, so sub-pixel scroll positions still count as "at the end". */
const EDGE = 2;

// Keep the catalogue and recent movie rows without retaining every film visited.
const MAX_ROWS = 40;
const offsets = new Map<string, number>();

/**
 * The sideways-scrolling part of a genre row. Scrolling itself is plain CSS
 * overflow (touch, trackpad, tabbing through cards all work without JS);
 * this component adds previous/next arrows and mouse dragging on desktop,
 * and keeps track of whether each end has been reached.
 */
export function ScrollRow({ id, heading, noun = "film", titleGroup, seeAll, children }: Props) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ scrollable: false, atStart: true, atEnd: true });

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setState({
      scrollable: max > EDGE,
      atStart: el.scrollLeft <= EDGE,
      atEnd: el.scrollLeft >= max - EDGE,
    });
  }, []);

  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollLeft = offsets.get(id) ?? 0;
    function onScroll() {
      if (!el?.clientWidth) return;
      offsets.delete(id);
      if (el.scrollLeft) offsets.set(id, el.scrollLeft);
      if (offsets.size > MAX_ROWS) offsets.delete(offsets.keys().next().value!);
      measure();
    }
    measure();
    el.addEventListener("scroll", onScroll, { passive: true });
    // Re-measure when the window (and so the card size) changes.
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const stopReveal = /^(film|serier)-/.test(id) ? revealRow(el) : undefined;
    const stopDrag = enableMouseDrag(el, styles.dragging);
    return () => {
      el.removeEventListener("scroll", onScroll);
      observer.disconnect();
      stopReveal?.();
      stopDrag();
    };
  }, [id, measure]);

  function scrollByPage(direction: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Most of a screen width, so the last visible card stays in view as an anchor.
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reduceMotion ? "auto" : "smooth" });
  }

  const trackId = `${id}-track`;

  return (
    <>
      <div className={styles.header}>
        {titleGroup}
        <div className={styles.actions}>
          {seeAll}
          {state.scrollable && (
            <div className={styles.arrows}>
              {/* aria-disabled instead of disabled: a disabled button drops keyboard
                  focus to <body> the moment you reach the end of the row. */}
              <button
                type="button"
                className={styles.arrow}
                aria-label={`Forrige ${noun} i ${heading}`}
                aria-controls={trackId}
                aria-disabled={state.atStart}
                onClick={() => !state.atStart && scrollByPage(-1)}
              >
                <Chevron direction="left" />
              </button>
              <button
                type="button"
                className={styles.arrow}
                aria-label={`Næste ${noun} i ${heading}`}
                aria-controls={trackId}
                aria-disabled={state.atEnd}
                onClick={() => !state.atEnd && scrollByPage(1)}
              >
                <Chevron direction="right" />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className={styles.viewport} data-more={state.scrollable && !state.atEnd}>
        <ul id={trackId} ref={trackRef} className={styles.track}>
          {children}
        </ul>
      </div>
    </>
  );
}

/** How far the mouse must move before a press counts as a drag rather than a click. */
const DRAG_THRESHOLD = 6;
/** How far a flick carries on: release speed (px/ms) × this many ms. */
const THROW_MS = 320;
/** Only the last bit of the movement counts for the release speed. */
const VELOCITY_WINDOW_MS = 90;

/** Fast at first, then slowing gently to a stop, like a sheet sliding on a table. */
const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;

/**
 * Hold the mouse button down anywhere on the row and move sideways to slide
 * it, like swiping on a phone. A short press is still a normal click on the
 * film. Only for mouse: touch already scrolls natively, and pens keep their
 * default behaviour. Returns a cleanup function.
 *
 * On release the row doesn't jump into place: it carries on in the direction
 * of the throw, slows down and settles with a poster neatly at the left edge.
 * With "Stop automatisk bevægelse" or reduced motion it settles at once.
 */
function enableMouseDrag(el: HTMLElement, draggingClass: string) {
  let pointerId: number | null = null;
  let startX = 0;
  let startScroll = 0;
  let dragging = false;
  let swallowClick = false;
  let samples: { t: number; x: number }[] = [];
  let frame = 0;

  /** Ends a glide in progress and gives scrolling back to CSS (with snapping). */
  function stopGlide() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    el.classList.remove(draggingClass);
  }

  /** Scroll positions where a poster lines up with the page text (the snap points). */
  function snapPoints() {
    const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
    const left = el.getBoundingClientRect().left - el.scrollLeft;
    const points = [...el.children].map((item) => item.getBoundingClientRect().left - left - pad);
    // The far end is a resting point too (see .item:last-child in GenreRow.module.css).
    return [...points, el.scrollWidth - el.clientWidth];
  }

  function glide(velocity: number) {
    const max = el.scrollWidth - el.clientWidth;
    const projected = el.scrollLeft - velocity * THROW_MS;
    const nearest = snapPoints().reduce((best, point) =>
      Math.abs(point - projected) < Math.abs(best - projected) ? point : best,
    );
    const to = Math.min(max, Math.max(0, nearest));
    const from = el.scrollLeft;
    const distance = to - from;
    if (prefersCalm() || Math.abs(distance) < 1) {
      el.scrollLeft = to;
      el.classList.remove(draggingClass);
      return;
    }
    // Longer throws take a little longer, so the speed stays believable.
    const duration = Math.min(1100, Math.max(450, Math.abs(distance) * 1.1));
    const start = performance.now();
    function step(now: number) {
      const t = Math.min(1, (now - start) / duration);
      el.scrollLeft = from + distance * easeOutQuart(t);
      if (t < 1) frame = requestAnimationFrame(step);
      else {
        frame = 0;
        el.classList.remove(draggingClass);
      }
    }
    frame = requestAnimationFrame(step);
  }

  function onDown(event: PointerEvent) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    stopGlide(); // Grabbing a moving row stops it where it is.
    pointerId = event.pointerId;
    startX = event.clientX;
    startScroll = el.scrollLeft;
    dragging = false;
    samples = [{ t: event.timeStamp, x: event.clientX }];
  }

  function onMove(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    const dx = event.clientX - startX;
    if (!dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      dragging = true;
      el.classList.add(draggingClass);
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // The pointer is already gone (e.g. released outside the window): drag without capture.
      }
    }
    el.scrollLeft = startScroll - dx;
    samples.push({ t: event.timeStamp, x: event.clientX });
    samples = samples.filter((s) => event.timeStamp - s.t <= VELOCITY_WINDOW_MS);
  }

  function onUp(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    if (!dragging) return;
    dragging = false;
    // Release speed in px/ms; holding still before letting go means no throw.
    const recent = samples.filter((s) => event.timeStamp - s.t <= VELOCITY_WINDOW_MS);
    const first = recent[0];
    const elapsed = first ? event.timeStamp - first.t : 0;
    const velocity = first && elapsed > 0 ? (event.clientX - first.x) / elapsed : 0;
    // The dragging class (no snapping) stays on until the glide has settled.
    glide(event.type === "pointercancel" ? 0 : velocity);
    // The release after a drag must not open the film under the mouse.
    swallowClick = true;
    setTimeout(() => (swallowClick = false), 0);
  }

  function onClick(event: MouseEvent) {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  // Stops the browser's own "drag a ghost copy of the image or link".
  const noNativeDrag = (event: DragEvent) => event.preventDefault();

  el.addEventListener("pointerdown", onDown);
  // A wheel or trackpad scroll takes over from a glide.
  el.addEventListener("wheel", stopGlide, { passive: true });
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onUp);
  el.addEventListener("click", onClick, true);
  el.addEventListener("dragstart", noNativeDrag);
  return () => {
    stopGlide();
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("wheel", stopGlide);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onUp);
    el.removeEventListener("click", onClick, true);
    el.removeEventListener("dragstart", noNativeDrag);
  };
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d={direction === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
