// The settings drop-down (SettingsPanel.astro). The gear opens it under the gear, non-modal at every
// width (phones too, the user's call). Esc, the ✕ and a click outside close it. The radios show
// the settings <html> has and save each change (settings.ts), which recolors the card live.
// The header persists across page changes, so each run first undoes the last.
import { cardThemes } from "../data/card-themes";
import type { CardTheme, Motion, Sound } from "../lib/settings";
import { currentSettings, resetSettings, saveSettings } from "./settings";

const SEEN_KEY = "zest-intro-seen"; // gate-intro.ts writes it
const HERO_KEY = "zest-hero-entered"; // hero-motion.ts: the entrance plays once per tab
let controller: AbortController | undefined;

export function initSettingsPanel(gear: HTMLButtonElement): void {
  controller?.abort();
  const panel = document.querySelector<HTMLDialogElement>("dialog#settings");
  if (!panel) return;
  controller = new AbortController();
  const { signal } = controller;
  const themeName = panel.querySelector<HTMLElement>(".settings-theme-name")!;
  const radios = (name: string) => [...panel.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];

  const show = () => {
    const { motion, cardTheme, sound } = currentSettings();
    for (const r of radios("motion")) r.checked = r.value === motion;
    for (const r of radios("sound")) r.checked = r.value === sound;
    for (const r of radios("card-theme")) r.checked = r.value === cardTheme;
    themeName.textContent = cardThemes.find((t) => t.id === cardTheme)?.name ?? "";
  };

  // Drag the drop-down by its title row, kept inside the window. Each opening starts back under the gear.
  // shortcut: a window resized smaller while the panel is open can leave it partly off screen; reopening fixes it.
  const head = panel.querySelector<HTMLElement>(".settings-head")!;
  let at = { x: 0, y: 0 };
  let drag: { x: number; y: number; from: typeof at; rect: DOMRect } | undefined;
  const place = (x: number, y: number) => {
    at = { x, y };
    panel.style.transform = x || y ? `translate(${x}px, ${y}px)` : "";
  };
  const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
  head.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || !matchMedia("(min-width: 48rem)").matches || (e.target as Element).closest("button")) return;
      e.preventDefault(); // no text selection while dragging
      head.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, from: at, rect: panel.getBoundingClientRect() };
    },
    { signal },
  );
  head.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return;
      const { rect } = drag;
      place(
        drag.from.x + clamp(e.clientX - drag.x, -rect.left, innerWidth - rect.right),
        drag.from.y + clamp(e.clientY - drag.y, -rect.top, innerHeight - rect.bottom),
      );
    },
    { signal },
  );
  for (const type of ["pointerup", "pointercancel"]) head.addEventListener(type, () => (drag = undefined), { signal });

  const open = () => {
    place(0, 0);
    show();
    panel.show();
    gear.setAttribute("aria-expanded", "true");
    radios("motion").find((r) => r.checked)?.focus();
  };
  // refocus: Esc and the ✕ hand focus back to the gear; a click elsewhere leaves it where the guest clicked.
  let refocus = true;
  const close = (back: boolean) => {
    refocus = back;
    panel.close();
  };
  panel.addEventListener(
    "close",
    () => {
      gear.setAttribute("aria-expanded", "false");
      if (refocus) gear.focus();
      refocus = true;
    },
    { signal },
  );

  gear.addEventListener("click", () => (panel.open ? close(true) : open()), { signal });
  panel.querySelector(".settings-close")!.addEventListener("click", () => close(true), { signal });
  // A non-modal dialog gets no Esc from the browser, so it is handled here.
  document.addEventListener("keydown", (e) => e.key === "Escape" && panel.open && !e.defaultPrevented && close(true), { signal });
  document.addEventListener(
    "pointerdown",
    (e) => panel.open && !panel.contains(e.target as Node) && !gear.contains(e.target as Node) && close(false),
    { signal },
  );
  // Tabbing out of the drop-down closes it.
  panel.addEventListener(
    "focusout",
    (e) => {
      const to = e.relatedTarget as Node | null;
      if (to && !panel.contains(to) && to !== gear) close(false);
    },
    { signal },
  );

  panel.addEventListener(
    "change",
    (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name === "motion") saveSettings({ motion: input.value as Motion });
      if (input.name === "card-theme") saveSettings({ cardTheme: input.value as CardTheme });
      if (input.name === "sound") saveSettings({ sound: input.value as Sound });
    },
    { signal },
  );
  // Reset (and any other change) shows in the radios at once.
  document.addEventListener("zest:settings", () => panel.open && show(), { signal });

  panel.querySelector(".settings-reset")!.addEventListener("click", () => resetSettings(), { signal });
  panel.querySelector(".settings-replay")!.addEventListener(
    "click",
    () => {
      // Clear both, so the gate plays and the hero's spin-drop entrance follows it.
      try {
        localStorage.removeItem(SEEN_KEY);
        sessionStorage.removeItem(HERO_KEY);
      } catch {}
      if (location.pathname === "/") {
        scrollTo({ top: 0, behavior: "instant" }); // not smooth: the reload follows at once
        location.reload();
      } else location.assign("/");
    },
    { signal },
  );
}
