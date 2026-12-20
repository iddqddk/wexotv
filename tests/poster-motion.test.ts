import type { MouseEvent, RefCallback } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { arriveAtPoster, rememberPoster } from "../components/poster-motion";

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

let clicked: { offsetWidth: number } = { offsetWidth: 0 };

function navigate(left = 20, destination?: DOMRect) {
  vi.useFakeTimers();
  vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn(), setTimeout });
  vi.stubGlobal("location", { href: "http://localhost/movie/550", pathname: "/movie/550" });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("innerWidth", 1200);
  vi.stubGlobal("innerHeight", 800);
  const preview = { style: {}, remove: vi.fn() };
  vi.stubGlobal("document", {
    documentElement: { hasAttribute: () => false },
    createElement: () => preview,
    body: { append: vi.fn() },
    querySelector: () => null,
  });

  const image = {
    naturalWidth: 342,
    currentSrc: "/poster.jpg",
    getBoundingClientRect: () => ({ top: 100, left, right: left + 160, bottom: 340, width: 160, height: 240 }),
  };
  const link = { style: {}, pathname: "/movie/1022256", offsetWidth: 0, closest: () => null, querySelector: () => image };
  clicked = link;
  rememberPoster({ currentTarget: link } as unknown as MouseEvent<HTMLAnchorElement>, destination);
  location.pathname = link.pathname;

  return preview;
}

it("ignores a detached poster ref while the next movie is arriving", () => {
  const preview = navigate();
  // React can detach the old ref after the URL already matches the new poster.
  const ref: RefCallback<HTMLDivElement> = arriveAtPoster;
  expect(() => ref(null)).not.toThrow();
  expect(preview.remove).not.toHaveBeenCalled();
});

it("animates a partially visible card after a swipe and a moderate wait", () => {
  const preview = navigate(-40);
  vi.advanceTimersByTime(550);
  vi.stubGlobal("requestAnimationFrame", (paint: FrameRequestCallback) => paint(550));
  const animate = vi.fn();
  const frame = {
    style: {}, animate,
    getBoundingClientRect: () => ({ top: 50, left: 20, bottom: 350, width: 200, height: 300 }),
  };
  arriveAtPoster(frame as unknown as HTMLDivElement);
  expect(animate).toHaveBeenCalledOnce();
  expect(preview.remove).toHaveBeenCalledOnce();
});

it("drops the preview once the old card is gone and nothing is loading", () => {
  const preview = navigate();
  vi.advanceTimersByTime(850);
  expect(preview.remove).toHaveBeenCalledOnce();
  const animate = vi.fn();
  arriveAtPoster({ animate } as unknown as HTMLDivElement);
  expect(animate).not.toHaveBeenCalled();
});

it("keeps the neighbour in view while the new title is loading and releases it on arrival", () => {
  const box = { top: 50, bottom: 350, left: 20, width: 200, height: 300 } as DOMRect;
  const preview = navigate(20, box);
  Object.assign(preview, { getBoundingClientRect: () => box });
  Object.assign(document, { querySelector: () => ({ offsetWidth: 375 }) });
  vi.advanceTimersByTime(900);
  expect(preview.remove).not.toHaveBeenCalled();

  vi.stubGlobal("requestAnimationFrame", (paint: FrameRequestCallback) => paint(900));
  const animate = vi.fn();
  const frame = { style: {}, animate, getBoundingClientRect: () => box };
  arriveAtPoster(frame as unknown as HTMLDivElement);
  expect(preview.remove).toHaveBeenCalledOnce();
  expect(animate).not.toHaveBeenCalled();
});

it("keeps the poster through a slow first load and still flies it in", () => {
  const preview = navigate();
  // Cold start: the old page (with the card) stays up for seconds before the title arrives.
  clicked.offsetWidth = 160;
  vi.advanceTimersByTime(3000);
  expect(preview.remove).not.toHaveBeenCalled();

  // The title arrives, but the browser is busy and its next frame comes late.
  clicked.offsetWidth = 0;
  let paint: FrameRequestCallback = () => {};
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => ((paint = callback), 1));
  const animate = vi.fn();
  const frame = {
    style: {}, animate,
    getBoundingClientRect: () => ({ top: 50, left: 20, bottom: 350, width: 200, height: 300 }),
  };
  arriveAtPoster(frame as unknown as HTMLDivElement);
  vi.advanceTimersByTime(1500);
  expect(preview.remove).not.toHaveBeenCalled();

  paint(4500);
  expect(animate).toHaveBeenCalledOnce();
  expect(preview.remove).toHaveBeenCalledOnce();
});
