// The character card's six themes, from the user's card generator
// (references/mock_design/anime_character_trading_card_generator.html, THEMES). A theme swaps only the
// card's own colors (and the settings preview's); nothing else on the site changes color.
// Base.astro turns this list into one <style>, keyed on <html data-card-theme>.
import type { CardTheme } from "../lib/settings";

type Vars = Record<`--card-${string}`, string>;

export interface CardThemeDef {
  id: CardTheme;
  name: string;
  /** Bright, accent and dark tones; the settings slot's chosen wash uses the accent (index 1). */
  swatch: [string, string, string];
  vars: Vars;
}

/** The generator's shading: a positive amount mixes toward white, a negative one toward black. */
function shade(hex: string, amount: number): string {
  const out = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16);
    const v = amount > 0 ? c + (255 - c) * amount : c * (1 + amount);
    return Math.round(v).toString(16).padStart(2, "0");
  });
  return `#${out.join("")}`;
}

/** Derives a theme's variables the way the generator does, from its background, accent and skill tag. */
function theme(id: CardTheme, name: string, bg: string, accent: string, skillTag: string, skillTagDark: string): CardThemeDef {
  const bright = shade(accent, 0.48);
  const dark = shade(accent, -0.52);
  return {
    id,
    name,
    swatch: [bright, accent, dark],
    vars: {
      "--card-bg": bg,
      "--card-bg-deep": shade(bg, -0.62),
      "--card-accent": accent,
      "--card-accent-bright": bright,
      "--card-accent-dark": dark,
      "--card-skill-tag": skillTag,
      "--card-skill-tag-dark": skillTagDark,
    },
  };
}

// Skill tags carry white text, so each one is checked for 4.5:1 (contrast.test.ts). The generator's
// values pass for every theme but Frost, whose #0284c7 was deepened to #0369a1 (5.9:1).
// Arcane Violet is the user's name for the generator's violet theme.
export const cardThemes: CardThemeDef[] = [
  theme("frost", "Celestial Frost", "#071324", "#38bdf8", "#0369a1", "#0c4a6e"),
  theme("violet", "Arcane Violet", "#0e0a1c", "#9b4dff", "#6d28d9", "#3b0764"), // the generator's red tag, made violet (the user's call)
  theme("crimson", "Crimson Eclipse", "#1c080d", "#ef4444", "#b91c1c", "#450a0a"),
  theme("gilded", "Gilded Abyss", "#181208", "#f59e0b", "#b45309", "#451a03"),
  theme("emerald", "Emerald Phantom", "#061914", "#10b981", "#047857", "#064e3b"),
  theme("sakura", "Sakura Void", "#1c0918", "#ec4899", "#be185d", "#500724"),
];

const block = (vars: Vars) => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";");

/** One stylesheet: Frost on the card and the preview by default, every theme keyed on <html>, plus which weapon the card's orb shows. */
export const cardThemeCss = [
  `:is(.char-card,.settings-mini){${block(cardThemes[0].vars)}}`,
  ...cardThemes.map((t) => `html[data-card-theme="${t.id}"] :is(.char-card,.settings-mini){${block(t.vars)}}`),
  `.cc-weapon{display:none}`,
  `html:not([data-card-theme]) .cc-weapon[data-weapon="${cardThemes[0].id}"],${cardThemes.map((t) => `html[data-card-theme="${t.id}"] .cc-weapon[data-weapon="${t.id}"]`).join(",")}{display:block}`,
].join("\n");
