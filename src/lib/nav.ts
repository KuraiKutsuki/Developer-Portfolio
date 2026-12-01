/** Shown within 80px of the top; hidden scrolling down, back scrolling up; moves under 8px change
    nothing. `pinned` (focus inside the nav, or its menu or settings open) always shows it. */
export function navHidden(o: { y: number; lastY: number; wasHidden: boolean; pinned: boolean }): boolean {
  if (o.pinned || o.y < 80) return false;
  if (Math.abs(o.y - o.lastY) < 8) return o.wasHidden;
  return o.y > o.lastY;
}
