import { BRAND_ASSETS } from "@/lib/assets";
import styles from "./Wordmark.module.css";

/** The WEXOTV logo: the designer's PNG when present, otherwise styled text. */
export function Wordmark({ size = "small" }: { size?: "small" | "large" }) {
  const className = size === "large" ? styles.large : styles.small;

  if (BRAND_ASSETS.wordmark) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={BRAND_ASSETS.wordmark} alt="WEXOTV" width={1200} height={446} className={`${styles.image} ${className}`} />
    );
  }

  return (
    <span className={`${styles.text} ${className}`}>
      WEXO<span className={styles.tv}>TV</span>
    </span>
  );
}
