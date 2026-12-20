"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { tmdbImageUrl } from "@/lib/images";
import { hitForEnter, MIN_QUERY_LENGTH as MIN_LENGTH, searchView, type SearchAnswer } from "@/lib/search-view";
import type { SearchHit } from "@/lib/tmdb-mappers";
import { rememberPoster } from "./poster-motion";
import styles from "./HeaderSearch.module.css";

/** Wait this long after the last key press before asking, so fast typing is one request. */
const DEBOUNCE_MS = 220;

/**
 * Search in the header: a round magnifier button (same style as the theme
 * button) that opens a search window in the middle of the screen. Films and
 * series appear as posters while you type, from our own /api/search (the
 * TMDB token stays on the server).
 *
 * Built on <dialog>.showModal(): the browser keeps focus inside, closes on
 * Escape and dims the page behind. Ctrl/⌘+K or "/" opens it from anywhere.
 * In the window, ↓ jumps to the results, arrows move between them and Enter
 * in the field opens the first hit.
 */
export function HeaderSearch() {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const cache = useRef(new Map<string, SearchHit[]>());
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<SearchAnswer | null>(null);

  const trimmed = query.trim();
  const key = trimmed.toLowerCase();

  // What to show is worked out from the query and the latest answer
  // (lib/search-view.ts, unit-tested), so the effect below only has to fetch.
  const state = searchView(query, answer);

  // Ask our API shortly after typing stops. An older answer never replaces a newer one.
  useEffect(() => {
    if (trimmed.length < MIN_LENGTH) return;
    const known = cache.current.get(key);
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        if (known) return setAnswer({ key, hits: known });
        try {
          const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
          if (!response.ok) throw new Error(String(response.status));
          const { items } = (await response.json()) as { items: SearchHit[] };
          cache.current.set(key, items);
          setAnswer({ key, hits: items });
        } catch {
          if (!controller.signal.aborted) setAnswer({ key, error: true });
        }
      },
      known ? 0 : DEBOUNCE_MS,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, key]);

  function openSearch() {
    if (dialog.current?.open) return input.current?.focus();
    dialog.current?.showModal();
    input.current?.select();
  }

  // Ctrl/⌘+K, or "/" when you're not typing somewhere else, opens the search.
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const typing = (event.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable]");
      if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") || (event.key === "/" && !typing)) {
        event.preventDefault();
        openSearch();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  function closeSearch() {
    dialog.current?.close();
  }

  /**
   * A poster was chosen: it flies to its place on the film page, the same
   * animation as the posters on the rest of the site (poster-motion.ts).
   * The window closes at once instead of fading, so it never covers the
   * flying poster (an open <dialog> always sits on top of the page).
   */
  function openHit(event: React.MouseEvent<HTMLAnchorElement>) {
    rememberPoster(event);
    const box = dialog.current;
    if (!box) return;
    box.dataset.instant = "";
    box.close();
    requestAnimationFrame(() => delete box.dataset.instant);
  }

  function hitLinks() {
    return [...(dialog.current?.querySelectorAll<HTMLAnchorElement>(`.${styles.hit}`) ?? [])];
  }

  function onInputKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      // One press closes, instead of the search field first clearing itself.
      event.preventDefault();
      closeSearch();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      hitLinks()[0]?.focus();
    } else if (event.key === "Enter") {
      event.preventDefault();
      // Only once the answer to what is typed now has arrived: while it is on
      // its way, the hits on screen belong to the previous query.
      // Same path as clicking the first poster, so it gets the same animation.
      if (hitForEnter(state)) hitLinks()[0]?.click();
    }
  }

  function onResultsKey(event: React.KeyboardEvent<HTMLUListElement>) {
    const all = hitLinks();
    const index = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (index < 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      all[Math.min(index + 1, all.length - 1)]?.focus();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      if (index === 0) input.current?.focus();
      else all[index - 1]?.focus();
    }
  }

  const hits = state.status === "done" || state.status === "loading" ? state.hits : [];

  let status = "Skriv titlen på en film eller serie.";
  if (trimmed.length === 1) status = "Skriv mindst 2 bogstaver.";
  else if (trimmed.length >= MIN_LENGTH) {
    if (state.status === "loading" && hits.length === 0) status = "Søger…";
    else if (state.status === "error") status = "Søgningen virker ikke lige nu. Prøv igen om lidt.";
    else if (state.status === "done")
      status =
        hits.length === 0
          ? `Ingen film eller serier matcher “${trimmed}”.`
          : `${hits.length} ${hits.length === 1 ? "titel" : "titler"} matcher “${trimmed}”`;
  }

  return (
    // A wrapper, so the header's own "hide the theme button on phones" rule leaves this button alone.
    <div className={styles.search}>
      <button type="button" className={styles.toggle} aria-haspopup="dialog" onClick={openSearch}>
        <span className="visually-hidden">Søg efter film og serier</span>
        <SearchIcon />
      </button>

      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={`${id}-label`}
        // A click on the dimmed area around the window (the dialog itself) closes it.
        onClick={(event) => event.target === event.currentTarget && closeSearch()}
      >
        <div className={styles.box}>
          <form role="search" className={styles.form} onSubmit={(event) => event.preventDefault()}>
            <label id={`${id}-label`} htmlFor={`${id}-input`} className="visually-hidden">
              Søg efter film og serier
            </label>
            <SearchIcon className={styles.icon} />
            <input
              ref={input}
              id={`${id}-input`}
              type="search"
              className={styles.input}
              placeholder="Søg efter film og serier"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              value={query}
              aria-describedby={`${id}-status`}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onInputKey}
            />
            {state.status === "loading" && <span className={styles.spinner} aria-hidden="true" />}
            <button type="button" className={styles.close} onClick={closeSearch}>
              <span className="visually-hidden">Luk søgning</span>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
          </form>

          <p id={`${id}-status`} className={styles.status} role="status">
            {status}
          </p>

          {hits.length > 0 && (
            <ul className={styles.results} onKeyDown={onResultsKey} aria-label="Søgeresultater" data-stale={state.status === "loading" || undefined}>
              {hits.map((hit) => (
                <li key={`${hit.kind}-${hit.id}`}>
                  <Link href={hit.href} className={styles.hit} onClick={openHit}>
                    {hit.posterPath ? (
                      // eslint-disable-next-line @next/next/no-img-element -- TMDB serves the size already
                      <img src={tmdbImageUrl(hit.posterPath, "w185")!} alt="" width={185} height={278} className={styles.poster} />
                    ) : (
                      <span className={styles.poster} aria-hidden="true" />
                    )}
                    <span className={styles.text}>
                      <span className={styles.title}>{hit.title}</span>
                      <span className={styles.meta}>
                        {hit.kind === "tv" ? "Serie" : "Film"}
                        {hit.year && `, ${hit.year}`}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </dialog>
    </div>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}
