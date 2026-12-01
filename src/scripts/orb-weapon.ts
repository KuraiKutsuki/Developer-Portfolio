// The character card's orb holds the card theme's weapon; CSS picks which one shows (cardThemeCss).
// When the guest picks a theme, the new weapon arrives in its own short move, about half a second:
// Full plays it, Reduced fades the weapon in, Off swaps it at once.
import { waapi, type WAAPIAnimation } from "animejs";
import type { CardTheme } from "../lib/settings";
import { currentSettings, motionLevel } from "./settings";

type Reveal = (el: HTMLElement) => WAAPIAnimation[];

// Once done, clear the inline styles the finished animation commits, so the weapon's CSS (its drop shadow) shows again.
const play = (el: HTMLElement, params: Parameters<typeof waapi.animate>[1]) =>
  waapi.animate(el, { ...params, onComplete: (a) => a.revert() });

// The weapon's resting drop shadow (.cc-weapon), kept in every filter keyframe so it never blinks off.
const SHADOW = "drop-shadow(0 1px 2px rgb(0 0 0 / 0.9))";

// Every sprite points hilt low-left, tip up-right; .cc-weapon's transform-origin sits on the hilt.
const reveals: Record<CardTheme, Reveal> = {
  // Frost: ice forms from hilt to tip, white-cold, then settles into its color.
  frost: (el) => [
    play(el, {
      clipPath: ["inset(100% 100% 0% 0%)", "inset(0% 0% 0% 0%)"],
      filter: [`brightness(3) saturate(0) ${SHADOW}`, `brightness(1) saturate(1) ${SHADOW}`],
      transform: ["scale(1.15)", "scale(1)"],
      duration: 650,
      ease: "out(3)",
    }),
  ],
  // Violet: the staff rises out of the orb and its gem flares once.
  violet: (el) => [
    play(el, {
      transform: ["translateY(85%) rotate(-12deg)", "translateY(-6%) rotate(3deg)", "translateY(0%) rotate(0deg)"],
      opacity: [0, 1, 1],
      filter: [
        `brightness(1) drop-shadow(0 0 0 #c084fc) ${SHADOW}`,
        `brightness(1.7) drop-shadow(0 0 5px #c084fc) ${SHADOW}`,
        `brightness(1) drop-shadow(0 0 0 #c084fc) ${SHADOW}`,
      ],
      duration: 700,
      ease: "out(2)",
    }),
  ],
  // Crimson: the scythe reaps in, swinging round its hilt past its rest and back.
  crimson: (el) => [
    play(el, {
      transform: ["rotate(-160deg) scale(0.8)", "rotate(14deg) scale(1)", "rotate(0deg) scale(1)"],
      opacity: [0, 1, 1],
      duration: 600,
      ease: "out(3)",
    }),
  ],
  // Gilded: the sword drops in from above and flashes as it lands.
  gilded: (el) => [
    play(el, {
      transform: { from: "translateY(-120%)", to: "translateY(0%)", duration: 300, ease: "in(2)" },
      // Even keyframes over 480ms: the flash peaks at 320ms, just after the landing.
      filter: [`brightness(1) ${SHADOW}`, `brightness(1) ${SHADOW}`, `brightness(2.4) ${SHADOW}`, `brightness(1) ${SHADOW}`],
      duration: 480,
      ease: "linear",
    }),
  ],
  // Emerald: the leaf blade grows out of its hilt and sways into place.
  emerald: (el) => [
    play(el, {
      transform: ["scale(0) rotate(-25deg)", "scale(1.08) rotate(6deg)", "scale(1) rotate(0deg)"],
      duration: 650,
      ease: "out(2)",
    }),
  ],
  // Sakura: a fast draw, the katana sliding out tip-first along its own line.
  sakura: (el) => [
    play(el, {
      transform: ["translate(-80%, 80%)", "translate(5%, -5%)", "translate(0%, 0%)"],
      filter: [`brightness(2.4) ${SHADOW}`, `brightness(1) ${SHADOW}`, `brightness(1) ${SHADOW}`],
      duration: 450,
      ease: "out(4)",
    }),
  ],
};

let controller: AbortController | undefined;
let running: WAAPIAnimation[] = [];

export function initOrbWeapon(): void {
  controller?.abort();
  const orb = document.querySelector<HTMLElement>(".char-card .cc-orb");
  if (!orb) return;
  controller = new AbortController();
  let shown = currentSettings().cardTheme;

  document.addEventListener(
    "zest:settings",
    () => {
      const theme = currentSettings().cardTheme;
      if (theme === shown) return;
      shown = theme;
      for (const a of running) a.revert();
      running = [];
      const el = orb.querySelector<HTMLElement>(`.cc-weapon[data-weapon="${theme}"]`);
      const level = motionLevel();
      if (!el || level === "off") return;
      running = level === "full" ? reveals[theme](el) : [play(el, { opacity: [0, 1], duration: 200, ease: "out(2)" })];
    },
    { signal: controller.signal },
  );
}
