"use client"; // Error boundaries must be Client Components

import Link from "next/link";

/**
 * Last safety net for unexpected crashes. Expected problems (TMDB down,
 * missing token, unknown movie) are handled closer to where they happen and
 * never reach this page.
 */
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page" style={{ paddingBlock: "4rem", display: "grid", gap: "1rem", justifyItems: "start" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "3rem", lineHeight: 1 }}>
        Noget gik galt
      </h1>
      <p style={{ color: "var(--text-muted)", maxWidth: "50ch" }}>
        Siden kunne ikke vises. Prøv igen, eller gå tilbage til forsiden.
      </p>
      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            minHeight: 48,
            padding: "0 1.4rem",
            border: 0,
            borderRadius: 999,
            background: "var(--marquee-red)",
            color: "var(--screen-white)",
            font: "inherit",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Prøv igen
        </button>
        <Link href="/">Til forsiden</Link>
      </div>
    </div>
  );
}
