"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isMotionStopped, subscribeToMotion } from "@/lib/motion-setting";
import styles from "./HeroTrailer.module.css";

/*
 * The trailer plays behind the movie page's backdrop, like a cinema lobby
 * screen: muted, without YouTube's controls, fading in just after playback starts
 * and fading back to the still image just before it ends.
 *
 * <TrailerProvider> holds the state, <HeroTrailerVideo> sits in the backdrop
 * and <TrailerControls> sits with the other buttons, so the controls stay
 * in the normal tab order next to "Gem på Min liste".
 *
 * We talk to the YouTube player with postMessage (the same messages the
 * official IFrame API sends), so no extra script has to be loaded.
 */

/** Start loading the muted trailer straight away (0 = right after the page is interactive). */
const AUTOPLAY_DELAY_MS = 0;
/** Start fading out this many seconds before the end, before YouTube shows its end screen. */
const FADE_OUT_LEAD_S = 1.5;
/** Must match the opacity transition in HeroTrailer.module.css. */
const FADE_MS = 1200;
/**
 * YouTube shows its own big pause button in the middle of the video for the
 * first seconds of playback, even with controls=0, and we can't style inside
 * the player. So the video stays invisible until it has played this long and
 * YouTube has hidden the button again; the still image shows meanwhile.
 */
const REVEAL_AT_S = 3;
/** Give up if the player has not started by then (e.g. embedding is blocked). */
const LOAD_TIMEOUT_MS = 12000;

const YT_ORIGIN = "https://www.youtube-nocookie.com";

/**
 * waiting: before the autoplay delay  ·  loading: player mounted, not yet playing
 * playing: visible  ·  fading: fading out  ·  off: no video (ended, stopped or autoplay skipped)
 */
type Status = "waiting" | "loading" | "playing" | "fading" | "off";

type TrailerState = {
  phone: boolean;
  touch: boolean;
  youtubeKey: string;
  title: string;
  status: Status;
  muted: boolean;
  run: number;
  startMuted: boolean;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  play: () => void;
  stop: () => void;
  toggleMute: () => void;
};

const TrailerContext = createContext<TrailerState | null>(null);

function useTrailer(): TrailerState {
  const value = useContext(TrailerContext);
  if (!value) throw new Error("Trailer components must be inside <TrailerProvider>");
  return value;
}

export function TrailerProvider({
  youtubeKey,
  title,
  children,
}: {
  youtubeKey: string;
  title: string;
  children: ReactNode;
}) {
  const [phone, setPhone] = useState(false);
  const [touch, setTouch] = useState(false);
  const [status, setStatus] = useState<Status>("waiting");
  const [muted, setMuted] = useState(true);
  // `run` remounts the iframe for "Se trailer" again; `startMuted` is fixed per run
  // so toggling sound later doesn't change the iframe src (which would restart it).
  const [run, setRun] = useState(0);
  const [startMuted, setStartMuted] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const send = useCallback((func: string, args: unknown[] = []) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args }),
      YT_ORIGIN,
    );
  }, []);

  const fadeOut = useCallback(() => {
    setStatus((s) => (s === "loading" || s === "playing" ? "fading" : s));
  }, []);

  // On phones the trailer is always user-initiated, including after rotation.
  useLayoutEffect(() => {
    const mobile = matchMedia("(max-width: 699px), (pointer: coarse) and (max-height: 500px)");
    const pointer = matchMedia("(pointer: coarse)");
    function update() {
      setTouch(pointer.matches);
      setPhone(mobile.matches);
      if (mobile.matches) setStatus("off");
    }
    update();
    mobile.addEventListener("change", update);
    pointer.addEventListener("change", update);
    return () => {
      mobile.removeEventListener("change", update);
      pointer.removeEventListener("change", update);
    };
  }, []);

  // Autoplay after a short delay, unless the visitor asked for less motion
  // (system setting or the footer switch) or to save data.
  useEffect(() => {
    const timer = setTimeout(() => {
      const saveData =
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ===
        true;
      setStatus((s) => (s !== "waiting" ? s : isMotionStopped() || saveData ? "off" : "loading"));
    }, AUTOPLAY_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // Flipping the footer switch on stops a trailer that started by itself.
  // One the visitor started with "Se trailer" keeps playing: they chose it.
  useEffect(
    () =>
      subscribeToMotion(() => {
        if (!isMotionStopped()) return;
        setStatus((s) => (s === "waiting" ? "off" : s));
        if (startMuted) fadeOut();
      }),
    [startMuted, fadeOut],
  );

  // Listen to the player while it is mounted.
  useEffect(() => {
    if (status !== "loading" && status !== "playing") return;

    let heardFromPlayer = false;
    // The player sends the duration once, then only currentTime updates.
    let duration = 0;
    function onMessage(event: MessageEvent) {
      if (event.origin !== YT_ORIGIN || event.source !== iframeRef.current?.contentWindow) return;
      let data: { event?: string; info?: unknown };
      try {
        data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      heardFromPlayer = true;
      const info = data.info as
        | { playerState?: number; currentTime?: number; duration?: number }
        | number
        | undefined;
      const state =
        data.event === "onStateChange" && typeof info === "number"
          ? info
          : typeof info === "object"
            ? info?.playerState
            : undefined;

      if (data.event === "onError") fadeOut();
      if (state === 0) fadeOut(); // 0 = ended

      if (typeof info === "object" && info) {
        if (info.currentTime && info.currentTime >= REVEAL_AT_S) {
          setStatus((s) => (s === "loading" ? "playing" : s));
        }
        if (info.duration) duration = info.duration;
        if (duration && info.currentTime && duration - info.currentTime < FADE_OUT_LEAD_S) {
          fadeOut();
        }
      }
    }
    window.addEventListener("message", onMessage);

    // The player only sends updates after we say we are listening. It may not be
    // ready on the first try, so repeat until it answers.
    const handshake = setInterval(() => {
      if (heardFromPlayer) return clearInterval(handshake);
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: run, channel: "widget" }),
        YT_ORIGIN,
      );
    }, 250);

    const giveUp = setTimeout(() => {
      setStatus((s) => (s === "loading" ? "off" : s));
    }, LOAD_TIMEOUT_MS);

    return () => {
      window.removeEventListener("message", onMessage);
      clearInterval(handshake);
      clearTimeout(giveUp);
    };
  }, [status, run, fadeOut]);

  // After the fade-out, remove the player so nothing keeps playing or loading.
  useEffect(() => {
    if (status !== "fading") return;
    const timer = setTimeout(() => setStatus("off"), FADE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const play = useCallback(() => {
    // Asked for by a click, so it starts with sound.
    setMuted(false);
    setStartMuted(false);
    setRun((r) => r + 1);
    setStatus("loading");
  }, []);

  const toggleMute = useCallback(() => {
    send(muted ? "unMute" : "mute");
    setMuted(!muted);
  }, [send, muted]);

  return (
    <TrailerContext.Provider
      value={{
        phone,
        touch,
        youtubeKey,
        title,
        status,
        muted,
        run,
        startMuted,
        iframeRef,
        play,
        stop: fadeOut,
        toggleMute,
      }}
    >
      {children}
    </TrailerContext.Provider>
  );
}

/** The video layer inside the backdrop. Decorative: all controls are <TrailerControls>. */
export function HeroTrailerVideo() {
  const { phone, youtubeKey, title, status, run, startMuted, iframeRef } = useTrailer();
  if (phone || status === "waiting" || status === "off") return null;

  const params = new URLSearchParams({
    autoplay: "1",
    mute: startMuted ? "1" : "0",
    controls: "0",
    disablekb: "1",
    fs: "0",
    iv_load_policy: "3",
    playsinline: "1",
    rel: "0",
    enablejsapi: "1",
    origin: window.location.origin,
  });

  return (
    <div className={`${styles.video} ${status === "playing" ? styles.visible : ""}`}>
      <iframe
        key={run}
        ref={iframeRef}
        src={`${YT_ORIGIN}/embed/${encodeURIComponent(youtubeKey)}?${params}`}
        title={`Trailer: ${title}`}
        allow="autoplay; encrypted-media"
        tabIndex={-1}
      />
    </div>
  );
}

/** "Se trailer" when nothing plays; stop and sound on/off while it plays. */
export function TrailerControls() {
  const { phone, touch, status, muted, play, stop, toggleMute } = useTrailer();
  // Tablets keep the decorative backdrop. Explicit playback gets real controls.
  if (phone || (touch && status === "off")) return <TrailerDialog />;
  const active = status === "loading" || status === "playing";
  const soundLabel = muted ? "Slå lyd til" : "Slå lyd fra";

  return (
    <>
      {/* One button for play/stop, so keyboard focus stays put when it switches. */}
      <button
        type="button"
        className={active ? styles.circle : styles.button}
        aria-label={active ? "Stop trailer" : undefined}
        title={active ? "Stop trailer" : undefined}
        onClick={active ? stop : play}
      >
        {active ? <StopIcon /> : <><PlayIcon /> Se trailer</>}
      </button>
      {active && (
        <button type="button" className={styles.circle} onClick={toggleMute}
          aria-label={soundLabel} title={soundLabel}>
          <SoundIcon muted={muted} />
        </button>
      )}
      <span className="visually-hidden" role="status">
        {status === "playing" ? (muted ? "Traileren kører uden lyd." : "Traileren kører med lyd.") : ""}
      </span>
    </>
  );
}

function TrailerDialog() {
  const { youtubeKey, title } = useTrailer();
  const dialog = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const key = encodeURIComponent(youtubeKey);

  useLayoutEffect(() => {
    const player = dialog.current;
    return () => player?.close();
  }, []);

  function close() {
    const player = dialog.current;
    if (document.fullscreenElement && player?.contains(document.fullscreenElement)) {
      void document.exitFullscreen();
    }
    player?.close();
    setOpen(false);
  }

  function show() {
    const player = dialog.current;
    if (!player) return;
    player.showModal();
    setOpen(true);
    // Fullscreen needs the original tap. The dialog covers the viewport if denied.
    screen.current?.requestFullscreen?.().catch(() => {
      // The modal already fills the viewport, including in iOS Safari.
    });
  }

  return (
    <>
      <button type="button" className={styles.button} onClick={show} aria-haspopup="dialog">
        <PlayIcon /> Se trailer
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-label={`Trailer for ${title}`}
        onClose={() => setOpen(false)}>
        <div ref={screen} className={styles.player}>
          <div className={styles.toolbar}>
            <a href={`https://www.youtube.com/watch?v=${key}`} target="_blank" rel="noopener noreferrer"
              onClick={close}>
              Åbn på YouTube
            </a>
            <button type="button" onClick={close}>Luk trailer</button>
          </div>
          {open && (
            <iframe
              title={`Trailer for ${title}`}
              src={`${YT_ORIGIN}/embed/${key}?autoplay=1&playsinline=1&rel=0&hl=da`}
              allow="autoplay; encrypted-media; fullscreen"
              allowFullScreen
            />
          )}
        </div>
      </dialog>
    </>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" />
      {muted ? (
        <path
          d="M16 9.5l5 5m0-5l-5 5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M15.5 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
