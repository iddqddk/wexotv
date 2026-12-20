/**
 * "Stop automatisk bevægelse" – the footer switch for WCAG 2.2.2
 * (Pause, Stop, Hide): nothing may move by itself for more than five seconds
 * unless the visitor can stop it.
 *
 * Off by default. When on, it is stored in this browser and shown as an
 * attribute on <html>, so plain CSS can stop animations everywhere and
 * scripts can ask `isMotionStopped()` before starting anything.
 * The operating system's "reduce motion" setting counts as on as well.
 */

export const MOTION_ATTR = "data-stop-motion";
const STORAGE_KEY = "wexotv:stop-motion";
const CHANGE_EVENT = "wexotv:motion-change";

/**
 * Runs in <head> before the page is painted, so a visitor who turned motion
 * off never sees the posters start moving first. Kept tiny and dependency-free.
 */
export const MOTION_BOOT_SCRIPT = `try{if(localStorage.getItem("${STORAGE_KEY}")==="1")document.documentElement.setAttribute("${MOTION_ATTR}","")}catch(e){}`;

/** True when the switch is on (not counting the system setting). */
export function isSwitchOn(): boolean {
  return document.documentElement.hasAttribute(MOTION_ATTR);
}

/** True when nothing should start moving by itself: the switch, or the system's reduce-motion setting. */
export function isMotionStopped(): boolean {
  return isSwitchOn() || matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function setMotionStopped(stopped: boolean): void {
  document.documentElement.toggleAttribute(MOTION_ATTR, stopped);
  try {
    if (stopped) localStorage.setItem(STORAGE_KEY, "1");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the setting still holds until the page is closed.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** For useSyncExternalStore: call `onChange` whenever the switch is flipped. */
export function subscribeToMotion(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}
