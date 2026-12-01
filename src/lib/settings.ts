export type Motion = "full" | "reduced" | "off";
export type CardTheme = "frost" | "violet" | "crimson" | "gilded" | "emerald" | "sakura";
/** The site theme. Only dark is designed so far; light is saved and applied, and gets its styles later. */
export type Theme = "dark" | "light";
/** Sound effects. Off by default; saved now, used once the site has sounds. */
export type Sound = "on" | "off";

export interface Settings {
  motion: Motion;
  cardTheme: CardTheme;
  theme: Theme;
  sound: Sound;
}

/** localStorage key. The value holds only the fields the guest chose. */
export const SETTINGS_KEY = "zest-settings";
/** The system's reduced-motion request, and the phones that default to Reduced. */
export const OS_REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
export const PHONE_QUERY = "(pointer: coarse) and (max-width: 820px)";

/**
 * Saved choices win; otherwise motion follows the system (off), then phones (reduced), then full.
 * Self-contained (no imports, no outer constants): Base.astro inlines its source as the pre-paint script.
 */
export function resolveSettings(raw: string | null, osReduced: boolean, isPhone: boolean): Settings {
  let saved: { motion?: unknown; cardTheme?: unknown; theme?: unknown; sound?: unknown } = {};
  try {
    saved = JSON.parse(raw || "{}") || {};
  } catch {}
  const motions = ["full", "reduced", "off"];
  const themes = ["frost", "violet", "crimson", "gilded", "emerald", "sakura"];
  return {
    motion: motions.includes(saved.motion as string) ? (saved.motion as Motion) : osReduced ? "off" : isPhone ? "reduced" : "full",
    cardTheme: themes.includes(saved.cardTheme as string) ? (saved.cardTheme as CardTheme) : "frost",
    theme: saved.theme === "light" ? "light" : "dark",
    sound: saved.sound === "on" ? "on" : "off",
  };
}
