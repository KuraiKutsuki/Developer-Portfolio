// The Quests section's paging, Show all and scroll entrance (QuestsSection.astro).
// Without this script every card shows and the buttons stay hidden. The page state (which cards
// are `hidden`) is the truth; animations only dress a change and always end on that state.
import {
  createTimeline,
  onScroll,
  splitText,
  stagger,
  utils,
  type AnimationParams,
  type TextSplitter,
  type Timeline,
} from "animejs";
import { pageCount, pageRange, pagingStatus } from "../lib/paging";
import { glitchChar, streaks } from "./headline-glitch";
import { motionLevel } from "./settings";

const DEAL_MS = 450;
const DEAL_GAP = 250;
const TYPE_MS = 22; // per character of the guide's line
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
  const bust = section.querySelector<HTMLElement>(".qs-bust")!;
  const bubble = section.querySelector<HTMLElement>(".qs-bubble")!;
  const buttons = [next, all];

  const total = items.length;
  let page = 0;
  let showAll = false;
  let turn: Timeline | undefined;
  let entrance: Timeline | undefined;
  /** The entrance's split text (the title's letters, the bubble's characters), undone when it ends. */
  let splits: TextSplitter[] = [];
  const unsplit = () => {
    splits.forEach((s) => s.revert());
    splits = [];
  };

  const showing = () => items.filter((li) => !li.hidden);
  const clean = () => [...items, title, bust, bubble, ...buttons].forEach((el) => el.removeAttribute("style"));

  /** The cards the current state shows: the page's, or all of them. */
  const shownByState = () => {
    const [start, end] = pageRange(total, page);
    return items.filter((_, i) => showAll || (i >= start && i < end));
  };

  function applyState() {
    const shown = shownByState();
    items.forEach((li) => (li.hidden = !shown.includes(li)));
    section!.toggleAttribute("data-paged", !showAll);
    next.hidden = showAll || pageCount(total) <= 1;
    allLabel.textContent = showAll ? "Show fewer" : "Show all";
  }

  /** Cards dealt in from the right toward the guide (Full), or faded in (Reduced). */
  const deal = (full: boolean): AnimationParams =>
    full
      ? { x: [80, 0], rotateY: [-35, 0], opacity: [0, 1], duration: DEAL_MS, ease: "out(3)" }
      : { opacity: [0, 1], duration: 300, ease: "out(2)" };
  const hiddenState = (full: boolean): AnimationParams => (full ? { x: 80, rotateY: -35, opacity: 0 } : { opacity: 0 });

  /** Next quests, Show all and Show fewer: the showing cards leave, the state changes, then the cards it
      shows are dealt in one after another. Off swaps at once. */
  function swap(change: () => void) {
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
      });
    entering.forEach((li, i) => turn!.add(li, deal(full), i ? `-=${DEAL_MS - DEAL_GAP}` : "+=0"));
  }

  // A swap already running ignores the click, so a page never shows four cards or none.
  const onNext = () => {
    if (turn) return;
    swap(() => (page = (page + 1) % pageCount(total)));
    status.textContent = pagingStatus(...pageRange(total, page), total);
  };

  const onAll = () => {
    if (turn) return;
    swap(() => (showAll = !showAll));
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

    utils.set(bust, full ? { y: 24, opacity: 0 } : { opacity: 0 });
    utils.set([bubble, ...buttons], full ? { y: 8, opacity: 0 } : { opacity: 0 });
    utils.set(cards, hiddenState(full));
    // The tear and the typing run only at Full; Reduced fades the title and bubble in whole.
    if (full) splits = [splitText(title, { chars: { class: "ht-char" } }), splitText(bubble, { chars: true })];
    const [letters, typed] = splits.map((s) => s.chars as HTMLElement[]);
    utils.set(full ? [...letters, ...typed] : title, { opacity: 0 });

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
      .add(bust, full ? { y: [24, 0], opacity: [0, 1], duration: 500, ease: "out(3)" } : fade(400), 0)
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
      entrance.add(typed, { opacity: [0, 1], duration: 1, delay: stagger(TYPE_MS) }, 600);
    } else entrance.add(title, fade(400), 150);
    cards.forEach((li, i) => {
      const at = 700 + i * DEAL_GAP;
      entrance!.label(`card-${i}`, at).add(li, deal(full), at);
    });
  }

  /** A Motion change mid-page: end what's running on the current state, then follow the new level. */
  const onSettings = () => {
    turn?.complete();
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
    turn?.revert();
    entrance?.revert();
    unsplit();
    next.removeEventListener("click", onNext);
    all.removeEventListener("click", onAll);
    document.removeEventListener("zest:settings", onSettings);
  };
}
