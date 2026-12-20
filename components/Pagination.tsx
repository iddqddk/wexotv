import Link from "next/link";
import styles from "./Pagination.module.css";

type Props = {
  basePath: string;
  page: number;
  totalPages: number;
};

/**
 * Plain links with ?page=N: every page has its own URL, so it can be shared,
 * bookmarked and opened in a new tab, and it works without JavaScript.
 */
export function Pagination({ basePath, page, totalPages }: Props) {
  if (totalPages <= 1) return null;

  const href = (n: number) => (n === 1 ? basePath : `${basePath}?page=${n}`);
  // A short window of page numbers around the current one, plus first and last.
  const numbers = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((n) => n >= 1 && n <= totalPages)
    .sort((a, b) => a - b);

  return (
    <nav className={styles.nav} aria-label="Sider">
      {page > 1 ? (
        <Link href={href(page - 1)} className={styles.step} rel="prev">
          Forrige
        </Link>
      ) : (
        <span className={`${styles.step} ${styles.disabled}`} aria-hidden="true">
          Forrige
        </span>
      )}

      <ol className={styles.numbers}>
        {numbers.map((n, i) => (
          <li key={n} className={styles.numberItem}>
            {i > 0 && n - numbers[i - 1] > 1 && (
              <span className={styles.gap} aria-hidden="true">
                …
              </span>
            )}
            {n === page ? (
              <span className={`${styles.number} ${styles.current}`} aria-current="page">
                {n}
              </span>
            ) : (
              <Link href={href(n)} className={styles.number} aria-label={`Side ${n}`}>
                {n}
              </Link>
            )}
          </li>
        ))}
      </ol>

      {page < totalPages ? (
        <Link href={href(page + 1)} className={styles.step} rel="next">
          Næste
        </Link>
      ) : (
        <span className={`${styles.step} ${styles.disabled}`} aria-hidden="true">
          Næste
        </span>
      )}
    </nav>
  );
}
