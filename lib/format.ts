import { isCappedTotal, TOTAL_RESULTS_CAP } from "./tmdb-mappers";

const numberFormat = new Intl.NumberFormat("da-DK");

/** 31204 -> "31.204" (Danish thousands separator). */
export function formatCount(value: number): string {
  return numberFormat.format(value);
}

const scoreFormat = new Intl.NumberFormat("da-DK", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 7.8 -> "7,8" (Danish decimal comma, always one decimal). */
export function formatScore(value: number): string {
  return scoreFormat.format(value);
}

/** Danish age ratings, read out in words for screen readers and tooltips. */
export function certificationLabel(code: string, country: "DK" | "US"): string {
  if (country === "US") return `Amerikansk aldersgrænse: ${code}`;
  if (code === "A") return "Tilladt for alle";
  if (/^\d+$/.test(code)) return `Dansk aldersgrænse: ${code} år`;
  return `Dansk aldersgrænse: ${code}`;
}

/**
 * The count shown next to a genre, always based on TMDB's total_results.
 * When TMDB hits its reporting ceiling we say "Over 20.000" instead of
 * presenting 20.001 as if it were exact.
 */
export function countLabel(value: number, kind: "movie" | "show"): string {
  const noun = kind === "movie" ? "film" : value === 1 ? "serie" : "serier";
  if (isCappedTotal(value)) return `Over ${formatCount(TOTAL_RESULTS_CAP)} ${noun}`;
  return `${formatCount(value)} ${noun}`;
}

/** Search results and share cards show about 155 characters. */
const DESCRIPTION_LENGTH = 155;

/** Shortens a plot for a meta description, ending on a whole word with "…". */
export function shortDescription(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= DESCRIPTION_LENGTH) return clean;
  const cut = clean.slice(0, DESCRIPTION_LENGTH - 1);
  // Stop at the last whole word, never mid-word.
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,.;:]$/, "")}…`;
}
