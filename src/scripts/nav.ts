// The nav bar (NavBar.astro): shows the gear (wired to the settings panel), the theme switch and the phone menu button, marks the current section,
// opens and closes the phone menu, and hides the bar while scrolling down (src/lib/nav.ts).
// The header persists across page changes, so each run first undoes the last.
import { sections } from "../data/nav";
import { navHidden } from "../lib/nav";
import { currentSettings, saveSettings } from "./settings";
import { initSettingsPanel } from "./settings-panel";

let controller: AbortController | undefined;

export function initNav(): void {
  controller?.abort();
  const nav = document.querySelector<HTMLElement>(".nav");
  const menu = nav?.querySelector<HTMLButtonElement>(".nav-menu");
  const label = menu?.querySelector<HTMLElement>(".nav-menu-label");
  const list = nav?.querySelector<HTMLElement>(".nav-list");
  const gear = nav?.querySelector<HTMLButtonElement>(".nav-gear");
  const theme = nav?.querySelector<HTMLButtonElement>(".nav-theme");
  if (!nav || !menu || !label || !list || !gear || !theme) return;
  controller = new AbortController();
  const { signal } = controller;
  gear.hidden = false;
  initSettingsPanel(gear);
  theme.hidden = false;

  const showTheme = () => theme.setAttribute("aria-pressed", String(currentSettings().theme === "light"));
  showTheme();
  theme.addEventListener("click", () => saveSettings({ theme: currentSettings().theme === "light" ? "dark" : "light" }), { signal });
  document.addEventListener("zest:settings", showTheme, { signal });

  const tabs = [...nav.querySelectorAll<HTMLAnchorElement>(".nav-tab")];
  // This page's sections, in page order (only the home page has them).
  const targets = sections.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => !!el);
  let current: string | undefined;
  let lastY = scrollY;
  let away = false;
  let frame = 0;

  const setCurrent = (id: string | undefined) => {
    if (id === current) return;
    current = id;
    for (const a of tabs) a.dataset.section === id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
    label.textContent = sections.find((s) => s.id === id)?.label ?? "Menu";
    menu.toggleAttribute("data-current", id !== undefined);
  };

  const update = () => {
    frame = 0;
    const y = scrollY;
    // The current section is the last one whose top has passed 40% down the screen; at the hero, none.
    const line = innerHeight * 0.4;
    setCurrent(targets.findLast((el) => el.getBoundingClientRect().top <= line)?.id);
    const pinned = nav.contains(document.activeElement) || nav.dataset.menuOpen !== undefined || gear.getAttribute("aria-expanded") === "true";
    const atEnd = y >= document.documentElement.scrollHeight - innerHeight - 1;
    away = navHidden({ y, lastY, wasHidden: away, pinned, atEnd });
    if (Math.abs(y - lastY) >= 8 || y < 80) lastY = y;
    nav.toggleAttribute("data-away", away);
  };
  const schedule = () => {
    frame ||= requestAnimationFrame(update);
  };

  const setMenu = (open: boolean, refocus = false) => {
    menu.setAttribute("aria-expanded", String(open));
    nav.toggleAttribute("data-menu-open", open);
    if (refocus) menu.focus();
    schedule();
  };
  setMenu(false);

  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"), { signal });
  list.addEventListener("click", (e) => (e.target as Element).closest("a") && setMenu(false), { signal });
  document.addEventListener("keydown", (e) => e.key === "Escape" && nav.dataset.menuOpen !== undefined && setMenu(false, true), { signal });
  document.addEventListener("pointerdown", (e) => nav.dataset.menuOpen !== undefined && !nav.contains(e.target as Node) && setMenu(false), { signal });
  // Tabbing out of an open menu closes it.
  nav.addEventListener("focusout", (e) => nav.dataset.menuOpen !== undefined && !nav.contains(e.relatedTarget as Node) && setMenu(false), { signal });
  nav.addEventListener("focusin", schedule, { signal });
  addEventListener("scroll", schedule, { passive: true, signal });
  addEventListener("resize", schedule, { passive: true, signal });
  signal.addEventListener("abort", () => cancelAnimationFrame(frame));
  update();
}
