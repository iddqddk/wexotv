import type { TmdbFailure } from "@/lib/tmdb";
import styles from "./ErrorNotice.module.css";

const MESSAGES: Record<TmdbFailure, { title: string; body: string }> = {
  missing_token: {
    title: "Filmdata er ikke sat op",
    body: "Serveren mangler TMDB_READ_ACCESS_TOKEN. Indsæt tokenet i .env.local og genstart serveren.",
  },
  unavailable: {
    title: "TMDB svarer ikke lige nu",
    body: "Filmdata kunne ikke hentes. Prøv at genindlæse siden om lidt.",
  },
  not_found: {
    title: "Ikke fundet",
    body: "TMDB kender ikke det, du leder efter.",
  },
};

/** Same wording for the same failure everywhere in the app. */
export function ErrorNotice({ reason, compact }: { reason: TmdbFailure; compact?: boolean }) {
  const message = MESSAGES[reason];
  return (
    <div className={compact ? `${styles.notice} ${styles.compact}` : styles.notice} role="status">
      <p className={styles.title}>{message.title}</p>
      <p className={styles.body}>{message.body}</p>
    </div>
  );
}
