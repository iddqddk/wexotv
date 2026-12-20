"use client";

import { rememberPoster } from "./poster-motion";
import Link from "next/link";
import { formatScore } from "@/lib/format";
import type { Rating } from "@/lib/tmdb-mappers";
import { PosterImage } from "./PosterImage";
import { StarIcon } from "./StarIcon";
import styles from "./MovieCard.module.css";

type Props = {
  title: string;
  year: string | null;
  posterPath: string | null;
  href?: string;
  /** Small label on the poster, e.g. "Serie". */
  badge?: string;
  /** TMDB audience score, shown in the poster's bottom corner. */
  rating?: Rating | null;
  sizes?: string;
  priority?: boolean;
};

/** The single card used in rows, genre grids and Min liste. */
export function MovieCard({ title, year, posterPath, href, badge, rating, sizes, priority }: Props) {
  const body = (
    <>
      <div className={styles.posterWrap}>
        <PosterImage path={posterPath} title={title} sizes={sizes} priority={priority} />
        {badge && <span className={styles.badge}>{badge}</span>}
        {rating && (
          <span className={styles.score}>
            <StarIcon />
            <span className="visually-hidden">Bedømmelse </span>
            {formatScore(rating.average)}
            <span className="visually-hidden"> ud af 10</span>
          </span>
        )}
      </div>
      <span className={styles.title}>{title}</span>
      {year && <span className={styles.year}>{year}</span>}
    </>
  );

  return href ? (
    <Link onClick={rememberPoster} href={href} className={`${styles.card} ${styles.link}`}>
      {body}
    </Link>
  ) : (
    <div className={styles.card}>{body}</div>
  );
}
