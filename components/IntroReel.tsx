"use client";

import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { INTRO_ATTR, INTRO_DONE_ATTR } from "@/lib/intro";
import styles from "./IntroReel.module.css";

/**
 * "Premiere", the opening reel on the front page (see lib/intro.ts for when it plays).
 * The front page's own posters drift past in tilted strips, the WEXOTV wordmark is
 * stamped out of the velvet so the posters show through the letters, the letters are
 * inked in with a glint, and the logo flies into the header as the lights come up.
 * Desktop only; touch screens and phones get a fade in from white (lib/intro.ts).
 */

// The boot script in <head> already decided whether to play; follow its attribute,
// and let go of the reel as soon as it is removed.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: [INTRO_ATTR] });
  return () => observer.disconnect();
}

const playing = () => document.documentElement.hasAttribute(INTRO_ATTR);

export function IntroReel({ logoSrc }: { logoSrc: string | null }) {
  // The server can't know, so it sends a plain cover that CSS shows only while
  // data-intro is set: the page never flashes before the reel takes over.
  const reel = useSyncExternalStore(subscribe, playing, () => null);
  if (reel === null) return <div className={styles.cover} aria-hidden="true" />;
  if (!reel) return null;
  return <Premiere logoSrc={logoSrc} />;
}

function Premiere({ logoSrc }: { logoSrc: string | null }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => play(root.current!), []);

  return (
    <div
      ref={root}
      className={styles.reel}
      style={logoSrc ? ({ "--wordmark": `url("${logoSrc}")` } as CSSProperties) : undefined}
    >
      <div className={styles.paper} aria-hidden="true" />
      <div className={styles.gallery} aria-hidden="true">
        <div className={styles.strips} />
        <div className={styles.stencil} />
      </div>
      {logoSrc && (
        // eslint-disable-next-line @next/next/no-img-element -- the same transparent pixels must land on the header
        <img className={styles.mark} src={logoSrc} width="1200" height="446" alt="" />
      )}
      <div className={styles.polish} aria-hidden="true" />
      <button className={styles.skip} type="button">Spring over</button>
    </div>
  );
}

function play(root: HTMLDivElement) {
  const html = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  const animations: Animation[] = [];
  const animate = (target: Element, frames: Keyframe[], duration: number, delay = 0, easing = "linear") => {
    const animation = target.animate(frames, { duration, delay, easing, fill: "both" });
    animations.push(animation);
    return animation;
  };
  const cancel = () => {
    controller.abort();
    animations.forEach((animation) => animation.cancel());
  };
  const finish = () => {
    if (signal.aborted) return;
    cancel();
    html.removeAttribute(INTRO_ATTR);
    html.setAttribute(INTRO_DONE_ATTR, "");
  };

  const mark = root.querySelector<HTMLImageElement>(`.${styles.mark}`);
  const destination = document.querySelector('header img[alt="WEXOTV"]')?.getBoundingClientRect();
  if (!mark || !destination?.width || !mark.animate || reduced.matches) {
    finish();
    return;
  }
  // "Start intro" (/?intro): drop the flag again, so the address stays the plain front page.
  if (new URLSearchParams(location.search).has("intro")) history.replaceState(history.state, "", "/");

  root.addEventListener("pointerdown", finish, { signal });
  root.addEventListener("click", finish, { signal });
  window.addEventListener("keydown", finish, { signal });
  for (const event of ["wheel", "touchmove", "pagehide"]) {
    window.addEventListener(event, finish, { passive: true, signal });
  }
  // Only a new width (a resized window) moves the header logo the flight aims at.
  const startWidth = innerWidth;
  window.addEventListener("resize", () => innerWidth !== startWidth && finish(), { passive: true, signal });
  reduced.addEventListener("change", finish, { signal });

  const { width, height, left, top } = mark.getBoundingClientRect();
  const landing = `translate(${destination.left - left}px, ${destination.top - top}px)
    scale(${destination.width / width}, ${destination.height / height})`;

  const strips = root.querySelector<HTMLElement>(`.${styles.strips}`)!;
  const started = performance.now();
  whenPostersReady(signal, 24, (posters) => {
    if (!posters) return finish();
    fillStrips(strips, posters);
    // Let the posters drift for a beat before the logo arrives. On a slow
    // load, shorten only that beat, but never below the opening move.
    const inkAt = Math.max(2430, Math.min(3400, 3780 - (performance.now() - started)));
    root.style.setProperty("--ink-at", `${inkAt}ms`);
    root.dataset.playing = "";

    const flight = inkAt + 1410;
    const duration = 760;
    animate(mark, [
      { transform: "translate(-50%, -50%) scale(1)" },
      { transform: landing },
    ], duration, flight, "cubic-bezier(.65,0,.19,1)");
    // Lights up: in the light theme the red logo turns into the header's black one on the way.
    if (html.dataset.theme === "light") {
      animate(mark, [{ filter: "none" }, { filter: "brightness(0)" }], duration * .63, flight + 80);
    }
    const paper = root.querySelector(`.${styles.paper}`)!;
    animate(paper, [{ opacity: 1 }, { opacity: 0 }], duration, flight, "ease-in-out").onfinish = finish;
  });
  return cancel;
}

// The home page streams in after the layout. Borrow the hero's posters and decode
// them before the reel starts, so no cover pops in late or blank. The cover
// waits at most 3s; then the reel plays with what it has (the logo alone if need
// be). Only when the catalogue isn't there at all is the page released at once.
function whenPostersReady(signal: AbortSignal, want: number, start: (posters: string[] | null) => void) {
  const began = performance.now();
  const requested = new Set<string>();
  const ready: string[] = [];
  const check = () => {
    if (signal.aborted) return;
    for (const image of document.querySelectorAll<HTMLImageElement>("[data-hero-lanes] img")) {
      const url = image.currentSrc || image.src;
      // Skip the blank placeholders for the lanes a small screen hides (WelcomeHero.tsx).
      if (requested.size >= want || !url || url.startsWith("data:") || requested.has(url)) continue;
      requested.add(url);
      const copy = new Image();
      copy.src = url;
      copy.decode().then(() => ready.push(url), () => {});
    }
    const waited = performance.now() - began;
    if (!requested.size && waited > 2000) {
      start(null);
    } else if (ready.length >= want || (ready.length >= 8 && waited > 1350) || waited > 3000) {
      start([...ready]);
    } else {
      window.setTimeout(check, 50);
    }
  };
  check();
}

function fillStrips(container: HTMLElement, posters: string[]) {
  if (!posters.length) return;
  const portrait = innerHeight > innerWidth;
  const length = portrait ? 11 : 13;
  for (let lane = 0; lane < 5; lane++) {
    const strip = document.createElement("div");
    // Stagger the wrap point so adjacent strips never mirror each other.
    for (let i = 0; i < length; i++) {
      const image = new Image();
      image.alt = "";
      image.src = posters[(lane * 7 + i) % posters.length];
      strip.append(image);
    }
    container.append(strip);
  }
}
