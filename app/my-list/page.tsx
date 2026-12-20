import type { Metadata } from "next";
import { MyListView } from "@/components/MyListView";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Min liste", alternates: { canonical: "/my-list" } };

/**
 * The list lives in the browser (localStorage), so this page is a static
 * shell and the client component fills it in. No TMDB call is needed: each
 * saved item already holds its title and poster.
 */
export default function MyListPage() {
  return (
    <div className={`page ${styles.wrap}`}>
      <h1 className={styles.title}>Min liste</h1>
      <p className={styles.note}>Gemmes kun i denne browser på denne enhed.</p>
      <MyListView />
    </div>
  );
}
