"use client";

/**
 * React hook that connects the pure rules in my-list.ts to localStorage.
 *
 * useSyncExternalStore is React's built-in way to read an outside store
 * (here: localStorage) so that every component showing the list stays in sync:
 * the save button on a movie page, the list page, and even other open tabs
 * (via the browser's "storage" event).
 */
import { useCallback, useSyncExternalStore } from "react";
import {
  addMovie,
  hasMovie,
  parseList,
  removeMovie,
  serializeList,
  STORAGE_KEY,
  type SavedMovie,
} from "./my-list";

const CHANGE_EVENT = "wexotv:my-list-change";
const EMPTY: SavedMovie[] = [];

// localStorage returns a new string each read; caching the parsed result per
// raw string keeps the same array reference, which useSyncExternalStore needs.
let lastRaw: string | null = null;
let lastList: SavedMovie[] = EMPTY;

function readStorage(): string | null | undefined {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return undefined; // Blocked storage is different from an empty list.
  }
}

function getSnapshot() {
  const raw = readStorage();
  if (raw === undefined) return null;
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastList = parseList(raw);
  }
  return lastList;
}

// On the server there is no localStorage, so the list is empty there.
function getServerSnapshot(): SavedMovie[] {
  return EMPTY;
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage); // other tabs
  window.addEventListener(CHANGE_EVENT, onChange); // this tab
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function update(change: (list: SavedMovie[]) => SavedMovie[]): boolean {
  const current = getSnapshot();
  if (!current) return false;
  const next = change(current);
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeList(next));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

const noopSubscribe = () => () => {};

export function useMyList() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const list = snapshot ?? EMPTY;

  // false during server render and hydration, true once the browser has read
  // storage. Lets the list page avoid flashing "empty" before the real data.
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  // Always start from the freshest stored value, not a possibly stale render.
  const save = useCallback((movie: SavedMovie) => update((items) => addMovie(items, movie)), []);
  const remove = useCallback((movie: SavedMovie) => update((items) => removeMovie(items, movie.id, movie.kind)), []);
  const isSaved = useCallback((movie: SavedMovie) => hasMovie(list, movie.id, movie.kind), [list]);

  return { list, ready, blocked: snapshot === null, save, remove, isSaved };
}
