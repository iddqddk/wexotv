"use client";

import { useSyncExternalStore } from "react";
import { isSwitchOn, setMotionStopped, subscribeToMotion } from "@/lib/motion-setting";
import styles from "./SiteFooter.module.css";

/**
 * Footer switch: "Stop automatisk bevægelse (WCAG 2.2.2)". Off by default.
 * A real <button role="switch">, so it works with keyboard and screen readers
 * and announces "til"/"fra" via aria-checked.
 */
export function MotionSwitch() {
  // The server can't know the stored choice, so it renders "off" and the browser corrects it.
  const on = useSyncExternalStore(subscribeToMotion, isSwitchOn, () => false);

  return (
    <div className={styles.motion}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby="motion-hint"
        className={styles.switch}
        onClick={() => setMotionStopped(!on)}
      >
        <span className={styles.track} aria-hidden="true">
          <span className={styles.thumb} />
        </span>
        Stop automatisk bevægelse
      </button>
      <span id="motion-hint" className={styles.hint}>
        Plakater og trailere starter ikke af sig selv (WCAG 2.2.2).
      </span>
    </div>
  );
}
