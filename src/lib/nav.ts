/** Shown within 80px of the top; hidden scrolling down, back scrolling up; moves under 8px change
    nothing. `pinned` (focus inside the nav, or its menu or settings open) always shows it. `atEnd`: the
    view sits at the page's very end, where a page that got shorter (the Quests paging) pulls it up; that
    move up isn't the guest scrolling, so it changes nothing either. */
export function navHidden(o: { y: number; lastY: number; wasHidden: boolean; pinned: boolean; atEnd?: boolean }): boolean {
  if (o.pinned || o.y < 80) return false;
  if (Math.abs(o.y - o.lastY) < 8 || (o.atEnd && o.y < o.lastY)) return o.wasHidden;
  return o.y > o.lastY;
}
