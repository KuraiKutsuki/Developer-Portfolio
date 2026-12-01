import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { cardThemes } from "../data/card-themes";

describe("contrastRatio", () => {
  it("is 21 for white on black and 1 for a color on itself", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#0369a1", "#0369a1")).toBeCloseTo(1, 5);
  });

  it("gives today's Frost skill tag 5.9:1 under white", () => {
    expect(contrastRatio("#ffffff", "#0369a1")).toBeGreaterThanOrEqual(5.9);
  });
});

describe("cardThemes", () => {
  it("lists the six themes, Frost first", () => {
    expect(cardThemes.map((t) => t.id)).toEqual(["frost", "violet", "crimson", "gilded", "emerald", "sakura"]);
  });

  it("keeps Frost's colors as the card had them", () => {
    const frost = cardThemes[0].vars;
    expect(frost["--card-bg"]).toBe("#071324");
    expect(frost["--card-bg-deep"]).toBe("#03070e");
    expect(frost["--card-accent"]).toBe("#38bdf8");
    expect(frost["--card-accent-bright"]).toBe("#98ddfb");
    expect(frost["--card-accent-dark"]).toBe("#1b5b77");
    expect(frost["--card-skill-tag"]).toBe("#0369a1");
    expect(frost["--card-skill-tag-dark"]).toBe("#0c4a6e");
  });

  // The award tag and the special pill set white text on the skill tag colors;
  // the handle and separator set the bright accent on the card's dark background.
  it.each(cardThemes)("$name: every text on a theme color reaches 4.5:1", ({ vars }) => {
    expect(contrastRatio("#ffffff", vars["--card-skill-tag"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#ffffff", vars["--card-skill-tag-dark"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(vars["--card-accent-bright"], vars["--card-bg"])).toBeGreaterThanOrEqual(4.5);
  });
});
