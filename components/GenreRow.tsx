import Link from "next/link";
import type { TmdbFailure } from "@/lib/tmdb";
import type { Rating } from "@/lib/tmdb-mappers";
import { ErrorNotice } from "./ErrorNotice";
import { MovieCard } from "./MovieCard";
import { ScrollRow } from "./ScrollRow";
import styles from "./GenreRow.module.css";

export type RowItem = {
  id: number;
  title: string;
  year: string | null;
  posterPath: string | null;
  href?: string;
  badge?: string;
  rating?: Rating | null;
};

type Props = {
  id: string;
  heading: string;
  /** e.g. "31.204 film" – always TMDB's total, never the number of cards shown. */
  countText?: string;
  seeAll?: { href: string; label: string };
  items: RowItem[];
  failure?: TmdbFailure;
};

/**
 * A horizontal row of posters. It scrolls sideways with touch, trackpad or
 * by tabbing through the cards (the browser scrolls the focused card into view);
 * on desktop <ScrollRow> adds previous/next arrows.
 */
export function GenreRow({ id, heading, countText, seeAll, items, failure }: Props) {
  const headingId = `${id}-heading`;

  const titleGroup = (
    <div className={styles.titleGroup}>
      <h3 id={headingId} className={styles.heading}>
        {heading}
      </h3>
      {countText && <span className={styles.count}>{countText}</span>}
    </div>
  );
  const seeAllLink = seeAll && (
    <Link href={seeAll.href} className={styles.seeAll}>
      {seeAll.label}
    </Link>
  );
  if (failure || items.length === 0) {
    return (
      <section className={styles.row} aria-labelledby={headingId}>
        <div className={styles.header}>
          {titleGroup}
          {seeAllLink}
        </div>
        {failure ? (
          <ErrorNotice reason={failure} compact />
        ) : (
          <p className={styles.empty}>TMDB har ingen titler i denne genre lige nu.</p>
        )}
      </section>
    );
  }

  return (
    <section className={styles.row} aria-labelledby={headingId}>
      <ScrollRow
        id={id}
        heading={heading}
        noun={items[0].href?.startsWith("/tv/") ? "serie" : "film"}
        titleGroup={titleGroup}
        seeAll={seeAllLink}
      >
        {items.map((item) => (
          <li key={item.id} className={styles.item}>
            <MovieCard
              title={item.title}
              year={item.year}
              posterPath={item.posterPath}
              href={item.href}
              badge={item.badge}
              rating={item.rating}
              sizes="(min-width: 900px) 260px, (min-width: 600px) 30vw, 45vw"
            />
          </li>
        ))}
      </ScrollRow>
    </section>
  );
}
