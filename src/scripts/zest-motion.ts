// Entrance motion for Zest windows, record cards and typed Zest lines. Content is fully visible
// without this script; it only marks windows and cards so CSS can hold each one back until it
// enters, and empties lines just before typing them back in.
import { motionLevel } from "./settings";

const TYPE_MS = 28;

let observer: IntersectionObserver | undefined;

/** Lines typing right now. A click or any key finishes them all at once. */
const typing = new Set<() => void>();
const finishAll = () => {
  for (const finish of [...typing]) finish();
};
document.addEventListener("click", finishAll);
document.addEventListener("keydown", finishAll);

/** Empties a line's text nodes (its Keyword spans stay) and returns a function that types it back in. */
function prepareLine(el: HTMLElement): () => void {
  el.dataset.typed = "";
  const ghost = el.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("data-zest-type");
  ghost.removeAttribute("data-typed");
  ghost.className = "zl-ghost";
  el.after(ghost);

  const parts: [Text, string][] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    // Source indentation renders as one space anyway; collapsing it keeps typing free of dead pauses.
    // Not \s: that would turn non-breaking spaces (Lv. 5) into breakable ones.
    parts.push([node, node.data.replace(/[ \t\n\r\f]+/g, " ")]);
    node.data = "";
  }
  const total = parts.reduce((n, [, text]) => n + text.length, 0);

  let frame = 0;
  const finish = () => {
    cancelAnimationFrame(frame);
    for (const [node, text] of parts) node.data = text;
    ghost.remove();
    typing.delete(finish);
  };

  let started = false;
  return () => {
    if (started) return;
    started = true;
    typing.add(finish);
    const start = performance.now();
    const tick = (now: number) => {
      let shown = Math.floor((now - start) / TYPE_MS);
      if (shown >= total) return finish();
      for (const [node, text] of parts) {
        node.data = text.slice(0, Math.max(0, shown));
        shown -= text.length;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
}

export function initZestMotion(): void {
  finishAll();
  observer?.disconnect();
  if (motionLevel() === "off") return;

  // What to run when each observed element first comes into view.
  const onEnter = new Map<Element, () => void>();
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer?.unobserve(entry.target);
        onEnter.get(entry.target)?.();
      }
    },
    // Any visible part counts (a tall window may never be 25% visible); start a little above the fold line.
    { rootMargin: "0px 0px -10% 0px" },
  );

  for (const win of document.querySelectorAll<HTMLElement>(".zest-window:not([data-entered])")) {
    win.dataset.motion = "ready";
    // The window is held closed now, so its lines can be emptied unseen; they type once it has switched on.
    const lines = [...win.querySelectorAll<HTMLElement>("[data-zest-type]:not([data-typed])")].map(prepareLine);
    win.addEventListener("zest:entered", () => lines.forEach((type) => type()), { once: true });
    onEnter.set(win, () => {
      const onEnd = (e: AnimationEvent) => {
        // Every window ends its entrance with the TV switch-on. A cancelled one still counts as ended.
        if (e.animationName !== "zw-crt-open") return;
        win.removeEventListener("animationend", onEnd);
        win.removeEventListener("animationcancel", onEnd);
        win.dispatchEvent(new CustomEvent("zest:entered"));
      };
      win.addEventListener("animationend", onEnd);
      win.addEventListener("animationcancel", onEnd);
      win.dataset.entered = "";
    });
    observer.observe(win);
  }

  // Record cards fade and rise in as they come into view (record-card.css holds them until then).
  for (const card of document.querySelectorAll<HTMLElement>(".record-card:not([data-entered])")) {
    card.dataset.motion = "ready";
    onEnter.set(card, () => (card.dataset.entered = ""));
    observer.observe(card);
  }

  // Lines outside any window type when they come into view.
  for (const el of document.querySelectorAll<HTMLElement>("[data-zest-type]:not([data-typed])")) {
    if (el.closest(".zest-window")) continue;
    onEnter.set(el, prepareLine(el));
    observer.observe(el);
  }
}
