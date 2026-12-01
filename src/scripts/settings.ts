// The guest's saved settings (src/lib/settings.ts), live on <html data-motion-level data-card-theme data-theme data-sound>.
// Base.astro's pre-paint script sets the attributes; these helpers read and change them, and tell
// every script through a "zest:settings" event. Blocked storage: changes still apply for this visit.
import { OS_REDUCED_QUERY, PHONE_QUERY, resolveSettings, SETTINGS_KEY, type Motion, type Settings } from "../lib/settings";

const root = () => document.documentElement;

/** The settings as <html> has them; a missing attribute reads as Full, Frost, dark and sound off. */
export function currentSettings(): Settings {
  const { motionLevel: motion, cardTheme, theme, sound } = root().dataset;
  return resolveSettings(JSON.stringify({ motion, cardTheme, theme, sound }), false, false);
}

export const motionLevel = (): Motion => currentSettings().motion;

function apply(settings: Settings): Settings {
  root().dataset.motionLevel = settings.motion;
  root().dataset.cardTheme = settings.cardTheme;
  root().dataset.theme = settings.theme;
  root().dataset.sound = settings.sound;
  document.dispatchEvent(new CustomEvent("zest:settings", { detail: settings }));
  return settings;
}

/** Saves only the fields the guest chose, so the rest keep following their defaults. */
export function saveSettings(patch: Partial<Settings>): Settings {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch {}
  const next = { ...(typeof saved === "object" && saved), ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {}
  return apply({ ...currentSettings(), ...patch });
}

export function resetSettings(): Settings {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {}
  return apply(resolveSettings(null, matchMedia(OS_REDUCED_QUERY).matches, matchMedia(PHONE_QUERY).matches));
}
