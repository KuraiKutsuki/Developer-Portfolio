// Hover glitch on the hero headline (the user's call, 2026-11-29; the second exception to DESIGN.md's
// no-glitch rule after the gate intro): the letter under the mouse tears. It is cut into horizontal
// strips that slide sideways on their own, furthest at the height the cursor touched it; red and cyan
// copies tear behind it, and streak lines shoot through. About 0.4s.
// Only with a mouse (hover and a fine pointer) and with motion allowed. The headline stays plain text
// in the HTML; splitText splits it here and keeps a hidden whole copy for screen readers.
import { splitText } from "animejs";
import { motionLevel } from "./settings";

const STRIPS = 5;
const STREAK_COLORS = ["var(--glitch-red)", "var(--glitch-cyan)", "#ffffff"];

let controller: AbortController | undefined;
let split: ReturnType<typeof splitText> | undefined;

export function initHeadlineGlitch(): void {
  controller?.abort();
  split?.revert();
  split = undefined;
  const headline = document.querySelector<HTMLElement>(".ht");
  if (!headline) return;
  if (motionLevel() !== "full") return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  controller = new AbortController();
  split = splitText(headline, { chars: { class: "ht-char" } });

  // One listener for every letter; pointerover bubbles from the letter under the mouse.
  headline.addEventListener(
    "pointerover",
    (e) => {
      if (e.pointerType === "touch") return;
      const ch = (e.target as Element).closest<HTMLElement>(".ht-char");
      if (!ch || ch.dataset.glitch !== undefined) return;
      // Read the boxes first, then write.
      const box = headline.getBoundingClientRect();
      const r = ch.getBoundingClientRect();
      glitchChar(ch, Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
      streaks(headline, box, r);
    },
    { signal: controller.signal },
  );
}

/** Tears one `.ht-char` letter (glitch.css), torn most at height `at` (0 top to 1 bottom); it is whole
    again when the tear ends. Also the Quests title's entrance (quests-motion.ts). */
export function glitchChar(ch: HTMLElement, at: number): void {
  if (ch.dataset.glitch !== undefined) return;
  // splitText fills data-char with the letter's index; the tear's copies need the letter itself.
  ch.dataset.char = ch.textContent ?? "";
  const strips = tear(ch, at);
  ch.dataset.glitch = "";
  // The red copy's tear is the last to end; then the letter is whole again.
  const end = (ev: AnimationEvent) => {
    if (ev.animationName !== "ht-tear-red") return;
    ch.removeEventListener("animationend", end);
    for (const s of strips) s.remove();
    delete ch.dataset.glitch;
  };
  ch.addEventListener("animationend", end);
}

/** Cuts the letter into strips at random heights; each slides sideways in four jumps, the strip
    nearest the cursor's height (`at`, 0 top to 1 bottom) the furthest. */
function tear(ch: HTMLElement, at: number): HTMLElement[] {
  const cuts = [0, ...Array.from({ length: STRIPS - 1 }, () => Math.random()).sort((a, b) => a - b), 1];
  const off = (amp: number) => `${((Math.random() < 0.5 ? -1 : 1) * amp * (0.4 + Math.random() * 0.6)).toFixed(3)}em`;
  return cuts.slice(0, -1).map((top, i) => {
    const bottom = cuts[i + 1];
    const near = 1 - Math.min(1, Math.abs((top + bottom) / 2 - at) * 2.5);
    const amp = 0.03 + 0.14 * near;
    const s = document.createElement("span");
    s.className = "ht-strip";
    s.setAttribute("aria-hidden", "true");
    s.textContent = ch.dataset.char ?? "";
    s.style.cssText =
      `clip-path:inset(${(top * 100).toFixed(1)}% 0 ${((1 - bottom) * 100).toFixed(1)}% 0);` +
      `--a:${off(amp)};--b:${off(amp)};--c:${off(amp * 0.7)};--d:${off(amp * 0.35)}`;
    ch.append(s);
    return s;
  });
}

/** Three thin lines shooting through the letter (red, cyan, white), gone with the glitch. */
export function streaks(headline: HTMLElement, box: DOMRect, r: DOMRect): void {
  for (let i = 0; i < 3; i++) {
    const s = document.createElement("span");
    s.className = "ht-streak";
    s.setAttribute("aria-hidden", "true");
    const w = r.width * (0.9 + Math.random() * 1.6);
    s.style.cssText =
      `left:${(r.left - box.left - w * Math.random() * 0.5).toFixed(1)}px;` +
      `top:${(r.top - box.top + r.height * (0.15 + Math.random() * 0.7)).toFixed(1)}px;` +
      `width:${w.toFixed(1)}px;background:${STREAK_COLORS[i]};animation-delay:${i * 60}ms`;
    s.addEventListener("animationend", () => s.remove(), { once: true });
    headline.append(s);
  }
}
