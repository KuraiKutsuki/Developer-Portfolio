import { describe, expect, it } from "vitest";
import { navHidden } from "./nav";

describe("navHidden", () => {
  it("always shows near the top of the page", () => {
    expect(navHidden({ y: 40, lastY: 10, wasHidden: false, pinned: false })).toBe(false);
    expect(navHidden({ y: 79, lastY: 900, wasHidden: true, pinned: false })).toBe(false);
  });

  it("hides scrolling down and returns scrolling up", () => {
    expect(navHidden({ y: 600, lastY: 500, wasHidden: false, pinned: false })).toBe(true);
    expect(navHidden({ y: 500, lastY: 600, wasHidden: true, pinned: false })).toBe(false);
  });

  it("ignores the pull up at the page's end when the page gets shorter", () => {
    expect(navHidden({ y: 643, lastY: 659, wasHidden: true, pinned: false, atEnd: true })).toBe(true);
    // Scrolling up from the end leaves it, so the bar returns.
    expect(navHidden({ y: 500, lastY: 659, wasHidden: true, pinned: false, atEnd: false })).toBe(false);
  });

  it("ignores moves under 8px", () => {
    expect(navHidden({ y: 604, lastY: 600, wasHidden: false, pinned: false })).toBe(false);
    expect(navHidden({ y: 596, lastY: 600, wasHidden: true, pinned: false })).toBe(true);
  });

  it("stays shown while pinned (focus inside, or a menu or settings open)", () => {
    expect(navHidden({ y: 900, lastY: 600, wasHidden: true, pinned: true })).toBe(false);
  });
});
