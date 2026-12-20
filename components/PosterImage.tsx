"use client";

import { arriveAtPoster } from "./poster-motion";
import { useState } from "react";
import Image from "next/image";
import { tmdbImageUrl, type PosterSize } from "@/lib/images";
import styles from "./PosterImage.module.css";

type Props = {
  path: string | null;
  title: string;
  detail?: boolean;
  /** Tells the browser how wide the poster is at each breakpoint, so it can load lazily and correctly. */
  sizes?: string;
  priority?: boolean;
};

/**
 * One place for every poster in the app. The box always keeps a 2:3 ratio,
 * so rows never jump while images load, and a missing poster becomes a
 * designed placeholder with the title instead of a broken image.
 */
export function PosterImage({ path, title, detail = false, sizes = "200px", priority }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const size: PosterSize = detail ? "w500" : "w342";
  const src = tmdbImageUrl(path, size);

  return (
    <div ref={detail && src ? arriveAtPoster : undefined} className={detail ? `${styles.frame} ${styles.detail}` : styles.frame}>
      {src && src !== failedSrc ? (
        <Image
          src={src}
          // The title is printed right below the card, so the image is decorative here.
          alt=""
          fill
          sizes={sizes}
          preload={priority}
          onError={() => setFailedSrc(src)}
          className={styles.image}
        />
      ) : (
        <div className={styles.fallback} aria-hidden="true">
          <span className={styles.fallbackIcon}>🎞</span>
          <span className={styles.fallbackTitle}>{title}</span>
          <span className={styles.fallbackNote}>Ingen plakat</span>
        </div>
      )}
    </div>
  );
}
