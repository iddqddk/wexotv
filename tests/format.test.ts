import { describe, expect, it } from "vitest";
import { countLabel, shortDescription } from "../lib/format";

describe("Genre count label", () => {
  it("shows TMDB's exact total with a Danish thousands separator", () => {
    expect(countLabel(13472, "movie")).toBe("13.472 film");
    expect(countLabel(1, "show")).toBe("1 serie");
    expect(countLabel(812, "show")).toBe("812 serier");
  });

  it("does not present TMDB's 20.001 ceiling as an exact number", () => {
    expect(countLabel(20001, "movie")).toBe("Over 20.000 film");
    expect(countLabel(20000, "movie")).toBe("20.000 film");
  });
});

describe("Meta description", () => {
  it("keeps a short plot as it is, with whitespace tidied", () => {
    expect(shortDescription("  A man   meets\na stranger.  ")).toBe("A man meets a stranger.");
  });

  it("cuts a long plot at a whole word and stays within 155 characters", () => {
    const plot = "Ord ".repeat(60) + "slut.";
    const short = shortDescription(plot);
    expect(short.length).toBeLessThanOrEqual(155);
    expect(short.endsWith("Ord…")).toBe(true);
  });
});
