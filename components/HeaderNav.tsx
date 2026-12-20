"use client";

import { useEffect, useRef, useState } from "react";
import { GENRES } from "@/lib/genres";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./SiteHeader.module.css";

type Section = "film" | "serier" | "genrer" | "liste";

const icons = {
  liste: "M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5L5 21Z",
  film: "M3 10h18v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z M3 10 2 6l18-4 1 4z M8 5l3 3 M14 3.5l3 3",
  serier: "M5 6h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Z M9 2l3 4 3-4 M10 10l5 3-5 3Z",
  genrer: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
};

function NavIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  );
}

function GenreMenu({ active }: { active: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);

  function close() {
    if (menu.current) menu.current.open = false;
  }

  useEffect(() => {
    function closeOutside(event: Event) {
      if (!menu.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !menu.current?.open) return;
      close();
      menu.current.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  return (
    <details ref={menu} className={styles.menu}>
      <summary className={styles.navLink} aria-current={active ? "location" : undefined}>
        <NavIcon name="genrer" /> Genrer <span aria-hidden="true">▾</span>
      </summary>
      <ul className={styles.dropdown}>
        {GENRES.map(({ slug, name }) => (
          <li key={slug}>
            <Link href={`/genre/${slug}`} onClick={close}>{name}</Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function HeaderNavLinks({ current }: { current?: Section }) {
  return (
    <nav aria-label="Hovedmenu" className={styles.navWrap}>
      <Link href="/#genrer" className={styles.navLink} aria-current={current === "film" ? "location" : undefined}>
        <NavIcon name="film" /> Film
      </Link>
      <Link href="/#serier" className={styles.navLink} aria-current={current === "serier" ? "location" : undefined}>
        <NavIcon name="serier" /> Serier
      </Link>
      <GenreMenu active={current === "genrer"} />
      <Link href="/my-list" className={styles.navLink} aria-current={current === "liste" ? "page" : undefined}>
        <NavIcon name="liste" /> Min liste
      </Link>
    </nav>
  );
}

/**
 * Marks the current section. Reading the pathname is request-time data in
 * Next.js 16, so <SiteHeader> wraps this in <Suspense> with the plain links
 * as fallback; the menu is usable before the highlight appears.
 */
export function HeaderNav() {
  const pathname = usePathname();
  const [inSeries, setInSeries] = useState(false);

  // The tabs share a path. Follow scrolling as well as taps.
  useEffect(() => {
    if (pathname !== "/") return;
    function update() {
      const series = document.getElementById("serier");
      setInSeries(!!series && series.getBoundingClientRect().top <= window.innerHeight / 3);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // The film rows stream in after this first measurement. Until they do,
    // the series section sits near the top, which wrongly marked "Serier" as
    // current on tablets and phones. Measure again whenever the page grows.
    const growth = new ResizeObserver(update);
    growth.observe(document.body);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      growth.disconnect();
    };
  }, [pathname]);

  if (pathname === "/my-list") return <HeaderNavLinks current="liste" />;
  if (pathname.startsWith("/genre/")) return <HeaderNavLinks current="genrer" />;
  const series = pathname.startsWith("/tv/") || (pathname === "/" && inSeries);
  return <HeaderNavLinks current={series ? "serier" : "film"} />;
}
