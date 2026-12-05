// The Quests section's paging, Show all and scroll entrance (QuestsSection.astro).
// Without this script every card shows and the buttons stay hidden. The page state (which cards
// are `hidden`) is the truth; animations only dress a change and always end on that state.
import {
  animate,
  createTimeline,
  onScroll,
  splitText,
  stagger,
  utils,
  type AnimationParams,
  type JSAnimation,
  type TextSplitter,
  type Timeline,
} from "animejs";
import { pageCount, pageRange, pagingStatus } from "../lib/paging";
import { afterGuide, announce, holdLine } from "./guide-lines";
import { glitchChar, streaks } from "./headline-glitch";
import { motionLevel } from "./settings";

const DEAL_MS = 450;
const DEAL_GAP = 250;
const TEAR_GAP = 30; // between the title's letters tearing in

let teardown: (() => void) | undefined;

export function initQuests(): void {
  teardown?.();
  teardown = undefined;

  const section = document.querySelector<HTMLElement>(".qs");
  if (!section) return;
  const items = [...section.querySelectorAll<HTMLLIElement>(".qs-cards > li")];
  const controls = section.querySelector<HTMLElement>(".qs-controls")!;
  const next = section.querySelector<HTMLButtonElement>(".qs-next")!;
  const all = section.querySelector<HTMLButtonElement>(".qs-all")!;
  const allLabel = all.querySelector<HTMLElement>(".fb-label")!;
  const status = section.querySelector<HTMLElement>(".qs-status")!;
  const title = section.querySelector<HTMLElement>(".qs-title")!;
  const host = section.querySelector<HTMLElement>(".qs-host")!;
  const bubble = section.querySelector<HTMLElement>(".qs-bubble")!;
  const buttons = [next, all];

  const total = items.length;
  let page = 0;
  let showAll = false;
  let turn: Timeline | undefined;
  let entrance: Timeline | undefined;
  /** Next quests tucking behind Show all, or sliding back out from behind it. */
  let slide: JSAnimation | undefined;
  /** Show all / Show fewer gliding to its new place and width while its label crossfades. */
  let morph: Timeline | undefined;
  // revert() would put back the inline styles set before the animation (the hidden pose), so clear them.
  const stopSlide = () => {
    slide?.pause();
    slide = undefined;
    next.removeAttribute("style");
  };
  const stopMorph = () => {
    morph?.pause();
    morph = undefined;
    all.removeAttribute("style");
    allLabel.removeAttribute("style");
  };
  /** The entrance's split title letters, undone when it ends. */
  let splits: TextSplitter[] = [];
  /** Puts the welcome back whole if the entrance ends before saying it (guide-lines.ts types it). */
  let unhold: (() => void) | undefined;
  /** Cancels waiting for her live model before the welcome. */
  let unwait: (() => void) | undefined;
  const unsplit = () => {
    splits.forEach((s) => s.revert());
    splits = [];
    unhold?.();
    unhold = undefined;
  };

  const showing = () => items.filter((li) => !li.hidden);
  const clean = () => [...items, title, host, bubble, ...buttons].forEach((el) => el.removeAttribute("style"));

  /** The cards the current state shows: the page's, or all of them. */
  const shownByState = () => {
    const [start, end] = pageRange(total, page);
    return items.filter((_, i) => showAll || (i >= start && i < end));
  };

  function applyState() {
    const label = showAll ? "Show fewer" : "Show all";
    const was = allLabel.textContent ?? "";
    const changing = was !== label;
    if (changing) stopMorph();
    const before = all.getBoundingClientRect();
    const shown = shownByState();
    items.forEach((li) => (li.hidden = !shown.includes(li)));
    section!.toggleAttribute("data-paged", !showAll);
    next.hidden = showAll || pageCount(total) <= 1;
    allLabel.textContent = label;
    if (changing) morphAll(before, was);
  }

  /** The label swap moves and resizes Show all (on phones it takes or gives back Next quests' place).
      It glides there from where it was (Full), its width eases, and the old label fades into the new. */
  function morphAll(before: DOMRect, was: string) {
    const level = motionLevel();
    if (level === "off" || controls.hidden) return;
    const label = allLabel.textContent ?? "";
    const to = all.getBoundingClientRect().width;
    // Laid out at its old width, so the glide starts exactly where it was.
    all.style.width = `${before.width}px`;
    const x = level === "full" ? before.left - all.getBoundingClientRect().left : 0;
    // Set now: the timeline's first frame lands a tick later, which would show the new place for a frame.
    utils.set(all, { x });
    allLabel.textContent = was;
    morph = createTimeline({ onComplete: stopMorph })
      .add(allLabel, { opacity: 0, duration: 110, ease: "in(2)" }, 0)
      .call(() => (allLabel.textContent = label), 110)
      .add(all, { x: [x, 0], width: [before.width, to], duration: level === "full" ? 360 : 240, ease: "inOut(3)" }, 0)
      .add(allLabel, { opacity: 1, duration: 180, ease: "out(2)" }, 150);
  }

  /** Cards dealt in from the right toward the guide (Full), or faded in (Reduced). */
  const deal = (full: boolean): AnimationParams =>
    full
      ? { x: [80, 0], rotateY: [-35, 0], opacity: [0, 1], duration: DEAL_MS, ease: "out(3)" }
      : { opacity: [0, 1], duration: 300, ease: "out(2)" };
  const hiddenState = (full: boolean): AnimationParams => (full ? { x: 80, rotateY: -35, opacity: 0 } : { opacity: 0 });

  /** Next quests, Show all and Show fewer: the showing cards leave, the state changes, then the cards it
      shows are dealt in one after another. Off swaps at once. */
  function swap(change: () => void, afterState?: (full: boolean) => void) {
    entrance?.complete();
    const leaving = showing();
    change();
    const level = motionLevel();
    if (level === "off") return applyState();
    const full = level === "full";
    const entering = shownByState();
    turn = createTimeline({
      onComplete: () => {
        turn = undefined;
        applyState();
        clean();
      },
    })
      .add(
        leaving,
        full
          ? { x: -60, opacity: 0, duration: 220, delay: stagger(60), ease: "in(2)" }
          : { opacity: 0, duration: 200, ease: "in(2)" },
      )
      .call(() => {
        applyState();
        utils.set(entering, hiddenState(full));
        afterState?.(full);
      });
    entering.forEach((li, i) => turn!.add(li, deal(full), i ? `-=${DEAL_MS - DEAL_GAP}` : "+=0"));
  }

  // A swap already running ignores the click, so a page never shows four cards or none.
  const onNext = () => {
    if (turn) return;
    swap(() => (page = (page + 1) % pageCount(total)));
    document.dispatchEvent(new CustomEvent("zest:quests", { detail: { moment: "next" } }));
    status.textContent = pagingStatus(...pageRange(total, page), total);
  };

  /** How far Next quests travels to sit behind Show all, like a folder slid under the one on top. */
  const behindAll = () => all.getBoundingClientRect().left - next.getBoundingClientRect().left;

  /** Show all: Next quests slides under Show all and is gone (Full), or fades (Reduced). */
  const tuckNext = (full: boolean) => {
    stopSlide();
    slide = animate(next, {
      ...(full ? { x: behindAll(), scale: 0.9 } : {}),
      opacity: { to: 0, ease: full ? "in(4)" : "out(2)" },
      duration: full ? 320 : 200,
      ease: "inOut(3)",
    });
  };

  /** Show fewer: Next quests slides back out from behind Show all to its place (Full), or fades in. */
  const untuckNext = (full: boolean) => {
    stopSlide();
    utils.set(next, full ? { x: behindAll(), scale: 0.9, opacity: 0 } : { opacity: 0 });
    slide = animate(next, {
      ...(full ? { x: 0, scale: 1 } : {}),
      opacity: { to: 1, ease: "out(4)" },
      duration: full ? 420 : 250,
      ease: "out(3)",
      onComplete: stopSlide,
    });
  };

  const onAll = () => {
    if (turn) return;
    const paged = pageCount(total) > 1; // with one page, Next quests never shows
    const level = motionLevel();
    if (paged && level !== "off" && !showAll) tuckNext(level === "full");
    swap(() => (showAll = !showAll), paged && showAll ? untuckNext : undefined);
    document.dispatchEvent(new CustomEvent("zest:quests", { detail: { moment: showAll ? "showAll" : "showFewer" } }));
    status.textContent = showAll ? `Showing all ${total} quests` : pagingStatus(...pageRange(total, page), total);
  };

  /** The once-only entrance: the guide rises in, the title tears in letter by letter (the hero
      headline's glitch), the bubble and buttons arrive, the guide's line types itself out, and each
      showing card is dealt in. */
  function armEntrance() {
    const level = motionLevel();
    if (level === "off") return;
    const full = level === "full";
    const cards = showing();
    const fade = (ms: number): AnimationParams => ({ opacity: [0, 1], duration: ms });

    utils.set(host, full ? { y: 24, opacity: 0 } : { opacity: 0 });
    utils.set([bubble, ...buttons], full ? { y: 8, opacity: 0 } : { opacity: 0 });
    utils.set(cards, hiddenState(full));
    // The tear and the typing run only at Full; Reduced fades the title and bubble in whole.
    if (full) splits = [splitText(title, { chars: { class: "ht-char" } })];
    const letters = (splits[0]?.chars ?? []) as HTMLElement[];
    utils.set(full ? letters : title, { opacity: 0 });
    // At Full the bubble arrives empty, keeping its size, and her welcome types in at 600ms.
    const welcome = bubble.textContent ?? "";
    if (full) unhold = holdLine(bubble);

    const trigger = onScroll({ target: section!, enter: { container: "85%", target: "top" }, repeat: false });
    entrance = createTimeline({
      autoplay: trigger,
      onComplete: () => {
        entrance = undefined;
        // A live observer re-renders the finished timeline on later scrolls, writing its end styles back.
        trigger.revert();
        unsplit();
        clean();
      },
    })
      .label("guide", 0)
      .add(host, full ? { y: [24, 0], opacity: [0, 1], duration: 500, ease: "out(3)" } : fade(400), 0)
      .add(bubble, full ? { y: [8, 0], opacity: [0, 1], duration: 400, ease: "out(3)" } : fade(300), 300)
      .add(buttons, full ? { y: [8, 0], opacity: [0, 1], duration: 350, delay: stagger(80), ease: "out(3)" } : fade(300), 450);
    if (full) {
      // Each letter appears torn and settles whole (~380ms, glitch.css); every sixth one fires streaks.
      letters.forEach((ch, i) =>
        entrance!.call(() => {
          ch.style.removeProperty("opacity");
          glitchChar(ch, Math.random());
          if (i % 6 === 0) streaks(title, title.getBoundingClientRect(), ch.getBoundingClientRect());
        }, 150 + i * TEAR_GAP),
      );
    } else entrance.add(title, fade(400), 150);
    // Her welcome waits for her live model, if it is still loading: she appears first, then speaks.
    entrance.call(() => {
      unwait = afterGuide(section!, () => {
        unhold = undefined;
        announce("welcome", welcome);
      });
    }, 600);
    cards.forEach((li, i) => {
      const at = 700 + i * DEAL_GAP;
      entrance!.label(`card-${i}`, at).add(li, deal(full), at);
    });
  }

  /** A Motion change mid-page: end what's running on the current state, then follow the new level. */
  const onSettings = () => {
    turn?.complete();
    // Ends on the state: the buttons keep no stray offset, width or fade.
    stopSlide();
    stopMorph();
    if (entrance && !entrance.began) {
      entrance.revert();
      entrance = undefined;
      unsplit();
      clean();
      armEntrance();
    } else entrance?.complete();
  };

  controls.hidden = false;
  applyState();
  armEntrance();
  next.addEventListener("click", onNext);
  all.addEventListener("click", onAll);
  document.addEventListener("zest:settings", onSettings);

  teardown = () => {
    unwait?.();
    turn?.revert();
    stopSlide();
    stopMorph();
    entrance?.revert();
    unsplit();
    next.removeEventListener("click", onNext);
    all.removeEventListener("click", onAll);
    document.removeEventListener("zest:settings", onSettings);
  };
}
