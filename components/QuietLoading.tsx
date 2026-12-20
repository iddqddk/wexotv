/**
 * Shown while a film, series or genre page (or Min liste) is on its way.
 * Deliberately empty: no grey placeholder boxes that only flash past. On a
 * film page the poster you clicked stays on screen and flies into place when
 * the page arrives (poster-motion.ts); every page fades in by itself
 * (globals.css). Keeps the footer below the screen and tells screen readers
 * that something is loading.
 *
 * The front page has its own loading state (app/loading.tsx): the real hero
 * and row headings, since those are known before TMDB answers.
 */
export function QuietLoading() {
  return (
    <div className="page" style={{ minHeight: "100svh" }} aria-busy="true">
      <span className="visually-hidden" role="status">
        Henter…
      </span>
    </div>
  );
}
