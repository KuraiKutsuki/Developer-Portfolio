// Yuzu's lines in the Quests section (QuestsSection.astro): which line she says, and when. Every line goes
// out as a `yuzu:say` event, and this script is the one that types it into her bubble (the live model, when
// it loads, listens to the same event). The section's entrance announces her welcome (quests-motion.ts).
import { nextInRotation, settledCard } from "../lib/guide";
import { motionLevel } from "./settings";

export const TYPE_MS = 22; // per character
const SWAP_MS = 120; // the last line fades out before the next one types
const SETTLE_MS = 500; // phones: after scrolling stops
const HOVER_MS = 120; // a pointer resting on a card, not sweeping past it
const IDLE_MS = 25_000; // quiet before an idle line

export type Moment = "welcome" | "welcomeBack" | "card" | "open" | "next" | "showAll" | "showFewer" | "head" | "face" | "body" | "idle";
/** `voice`: the line's voice clip, a path under GUIDE_BASE, if one is recorded (guide-model.ts plays it). */
export type YuzuSay = { moment: Moment; text: string; ms: number; card?: number; voice?: string };
type Lines = {
  welcome: string;
  welcomeBack: string;
  next: string[];
  showAll: string;
  showFewer: string;
  idle: string[];
  clickHead: string[];
  clickFace: string[];
  clickBody: string[];
  voice?: Record<string, string>;
};

/** Set once any line has been said, so a late welcome never talks over a line already chosen. */
let said = false;
/** The section's voice clips by line text (questsSection.lines.voice). */
let voices: Record<string, string> = {};

/** Announces a line. At Full it types (`ms` is its fade-out and typing time); otherwise it swaps in whole (`ms` 0).
    A quest's own clip comes as `voice`; any other line's is looked up by its text. */
export function announce(moment: Moment, text: string, card?: number, voice?: string): void {
  if (moment === "welcome" && said) return;
  said = true;
  const ms = motionLevel() === "full" ? SWAP_MS + text.length * TYPE_MS : 0;
  voice ??= voices[text];
  document.dispatchEvent(new CustomEvent<YuzuSay>("yuzu:say", { detail: { moment, text, ms, card, voice } }));
}

/** Runs `fn` now, or once her live model is in (or has given up) if it is still loading (guide-model.ts).
    Returns a function that cancels the wait. */
export function afterGuide(section: HTMLElement, fn: () => void): () => void {
  if (!section.dataset.guide) {
    fn();
    return () => {};
  }
  document.addEventListener("yuzu:ready", fn, { once: true });
  return () => document.removeEventListener("yuzu:ready", fn);
}

/** Two spans, the said text and the invisible rest, so a typing line wraps exactly as it does whole and the
    bubble keeps its size. (Per-letter spans lose kerning and wrap a line longer.) */
function spans(bubble: HTMLElement, text: string) {
  const shown = document.createElement("span");
  const rest = document.createElement("span");
  rest.className = "qs-unsaid";
  bubble.replaceChildren(shown, rest);
  const to = (n: number) => {
    shown.textContent = text.slice(0, n);
    rest.textContent = text.slice(n);
  };
  return { shown, to };
}

/** Before the entrance types the welcome: the bubble keeps its size with nothing said yet. Returns a function
    that puts the line back whole, if the entrance ends before saying it and no other line has replaced it. */
export function holdLine(bubble: HTMLElement): () => void {
  const text = bubble.textContent ?? "";
  const { shown, to } = spans(bubble, text);
  to(0);
  return () => {
    if (shown.isConnected) bubble.textContent = text;
  };
}

let teardown: (() => void) | undefined;

export function initGuideLines(): void {
  teardown?.();
  teardown = undefined;
  said = false;

  const section = document.querySelector<HTMLElement>(".qs");
  const bubble = section?.querySelector<HTMLElement>(".qs-bubble");
  const json = document.getElementById("qs-lines")?.textContent;
  if (!section || !bubble || !json) return;
  const lines = JSON.parse(json) as Lines;
  voices = lines.voice ?? {};
  const cards = [...section.querySelectorAll<HTMLLIElement>(".qs-cards > li")];
  const idleMs = Number(section.dataset.idleMs) || IDLE_MS; // data-idle-ms shortens it for browser checks

  // ---- Typing: the one writer of the bubble ----
  let frame = 0;
  let fade: Animation | undefined; // the last line fading out
  let next = ""; // the line to type once it has
  let nextEl = bubble; // and the bubble it belongs to
  // Where her lines go: her bubble in an open dossier while her bust is there (guide-model.ts), else her own.
  const target = () => document.querySelector<HTMLElement>("dialog[open] .ds-bubble") ?? bubble;
  const type = (el: HTMLElement, text: string) => {
    const { to } = spans(el, text);
    to(0);
    let start: number | undefined;
    const step = (now: number) => {
      // Timed by the frames' own clock: an event can carry a later time than the next frame's stamp, which
      // made the count negative and flashed the whole line for one frame.
      start ??= now;
      const n = Math.floor((now - start) / TYPE_MS);
      if (n < text.length) {
        to(n);
        frame = requestAnimationFrame(step);
      } else el.textContent = text;
    };
    frame = requestAnimationFrame(step);
  };
  // Off screen or under a dossier, nobody sees her bubble: a line being typed shows whole at once, and a new
  // one swaps in whole, so nothing types unseen.
  const unseen = () => target() === bubble && (!inView || document.documentElement.hasAttribute("data-dossier-open"));
  const finish = () => {
    if (!unseen() || !next || nextEl !== bubble) return;
    cancelAnimationFrame(frame);
    fade?.cancel();
    fade = undefined;
    bubble.textContent = next;
  };
  const dossier = new MutationObserver(finish);
  dossier.observe(document.documentElement, { attributes: true, attributeFilter: ["data-dossier-open"] });

  const onSay = (e: Event) => {
    const { text, ms } = (e as CustomEvent<YuzuSay>).detail;
    arm(ms);
    cancelAnimationFrame(frame);
    next = text;
    const el = (nextEl = target());
    if (!ms || unseen()) {
      fade?.cancel();
      fade = undefined;
      el.textContent = text;
      return;
    }
    if (fade) return; // the fade already running types the newest line when it ends
    const out = el.animate([{ color: "transparent" }], { duration: SWAP_MS, easing: "ease-in", fill: "forwards" });
    fade = out;
    out.finished.then(
      () => {
        fade = undefined;
        if (nextEl.isConnected) type(nextEl, next); // a dossier's bubble can be gone by now
        out.cancel(); // after the new line is emptied, so the old one never shows again
      },
      () => {},
    );
  };

  // ---- Which line ----
  let current: HTMLLIElement | undefined; // the card her line is about, if any
  const rotation = { idle: -1, next: -1, clickHead: -1, clickFace: -1, clickBody: -1 };
  const say = (moment: Moment, text: string, card?: HTMLLIElement) => {
    current = card;
    announce(moment, text, card ? cards.indexOf(card) : undefined, card?.dataset.guideVoice);
  };
  const sayNext = (moment: Moment, list: keyof typeof rotation) => {
    rotation[list] = nextInRotation(lines[list].length, rotation[list]);
    say(moment, lines[list][rotation[list]]);
  };
  const sayCard = (li: HTMLLIElement | null | undefined) => {
    if (li && li !== current && li.dataset.guideLine) say("card", li.dataset.guideLine, li);
  };

  // Pointing at a card (with a mouse) or focusing anything in it.
  // A hover waits HOVER_MS, so a sweep across the board doesn't start a line (and a gesture) for every card.
  const pointer = matchMedia("(hover: hover)");
  let hover = 0;
  const onOver = (e: PointerEvent) => {
    clearTimeout(hover);
    if (!pointer.matches || e.pointerType !== "mouse") return;
    const li = (e.target as Element).closest<HTMLLIElement>(".qs-cards > li");
    if (li) hover = window.setTimeout(() => sayCard(li), HOVER_MS);
  };
  const onLeave = () => clearTimeout(hover);
  const onFocus = (e: FocusEvent) => sayCard((e.target as Element).closest<HTMLLIElement>(".qs-cards > li"));

  const onQuests = (e: Event) => {
    const { moment } = (e as CustomEvent<{ moment: "next" | "showAll" | "showFewer" }>).detail;
    if (moment === "next") sayNext("next", "next");
    else say(moment, lines[moment]);
  };
  const onHit = (e: Event) => {
    const { area } = (e as CustomEvent<{ area: "Head" | "Face" | "Body" }>).detail;
    if (area === "Head") sayNext("head", "clickHead");
    else if (area === "Face") sayNext("face", "clickFace");
    else sayNext("body", "clickBody");
  };

  // ---- In view: the quiet timer, coming back, and phones' settle lines ----
  let inView = false;
  let seen = false;
  let away = false; // left view after having been in it
  let quiet = 0;
  /** The quiet timer, counted from the end of the line being typed, so an idle line never cuts one off. */
  const arm = (typing = 0) => {
    clearTimeout(quiet);
    if (inView) quiet = window.setTimeout(() => sayNext("idle", "idle"), idleMs + typing);
  };
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) {
      if (away) say("welcomeBack", lines.welcomeBack);
      away = false;
      seen = true;
    } else if (seen) away = true;
    finish();
    arm();
    // Edges that only touch count as intersecting; the 1px inset makes "just touching" count as away.
  }, { rootMargin: "-1px 0px" });
  observer.observe(section);

  // Phones have no hover: the card that settles mid-screen after scrolling gets its line. The card just
  // talked about isn't repeated until another one has had its turn.
  const touch = matchMedia("(hover: none)");
  let lastSettled: HTMLLIElement | undefined;
  let settle = 0;
  const onScroll = () => {
    arm();
    clearTimeout(settle);
    if (!touch.matches || !inView) return;
    settle = window.setTimeout(() => {
      const shown = cards.filter((li) => !li.hidden);
      const i = settledCard(shown.map((li) => li.getBoundingClientRect()), innerHeight);
      if (i >= 0 && shown[i] !== lastSettled) {
        lastSettled = shown[i];
        sayCard(shown[i]);
      }
    }, SETTLE_MS);
  };

  const activity = ["pointermove", "keydown", "wheel", "touchstart"] as const;
  document.addEventListener("yuzu:say", onSay);
  document.addEventListener("zest:quests", onQuests);
  document.addEventListener("yuzu:hit", onHit);
  section.addEventListener("pointerover", onOver);
  section.addEventListener("pointerleave", onLeave);
  section.addEventListener("focusin", onFocus);
  addEventListener("scroll", onScroll, { passive: true });
  const onActivity = () => arm();
  activity.forEach((type) => addEventListener(type, onActivity, { passive: true }));

  teardown = () => {
    cancelAnimationFrame(frame);
    fade?.cancel();
    clearTimeout(quiet);
    clearTimeout(settle);
    clearTimeout(hover);
    observer.disconnect();
    dossier.disconnect();
    document.removeEventListener("yuzu:say", onSay);
    document.removeEventListener("zest:quests", onQuests);
    document.removeEventListener("yuzu:hit", onHit);
    section.removeEventListener("pointerover", onOver);
    section.removeEventListener("pointerleave", onLeave);
    section.removeEventListener("focusin", onFocus);
    removeEventListener("scroll", onScroll);
    activity.forEach((type) => removeEventListener(type, onActivity));
  };
}
