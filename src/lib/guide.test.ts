import { describe, expect, it, vi } from "vitest";
import { bustRoom, frame, guideAsset, MOTIONS, nextInRotation, pickMotion, seenAlpha, settledCard, whenIdle } from "./guide";

describe("frame", () => {
  it("fills the stage with the top share of her height, centred, 2% from the top", () => {
    const f = frame(400, 800, 1000, 2000, 0.55);
    expect(f.scale).toBeCloseTo(0.7273, 4);
    expect(f.x).toBeCloseTo(-163.6, 1);
    expect(f.y).toBe(16);
  });
});

describe("nextInRotation", () => {
  it("wraps after the last line and starts at the first", () => {
    expect(nextInRotation(3, 2)).toBe(0);
    expect(nextInRotation(3, -1)).toBe(0);
    expect(nextInRotation(3, 0)).toBe(1);
  });
});

describe("settledCard", () => {
  it("picks the card nearest the screen's middle", () => {
    expect(settledCard([{ top: 0, bottom: 100 }, { top: 350, bottom: 450 }], 800)).toBe(1);
  });

  it("picks none when no card sits in the middle 40%", () => {
    expect(settledCard([{ top: 0, bottom: 100 }], 800)).toBe(-1);
  });
});

describe("guideAsset", () => {
  it("keeps an absolute base and joins with one slash", () => {
    expect(guideAsset("https://g.vercel.app/", "/haru/x.json")).toBe("https://g.vercel.app/haru/x.json");
  });

  it("joins a local base with or without a trailing slash", () => {
    expect(guideAsset("/live2d", "haru/x.json")).toBe("/live2d/haru/x.json");
    expect(guideAsset("/live2d/", "haru/x.json")).toBe("/live2d/haru/x.json");
  });
});

describe("pickMotion", () => {
  it("skips a motion played recently when another is free", () => {
    expect(pickMotion([1, 2], [1])).toBe(2);
  });
  it("falls back to the first when every motion was played recently", () => {
    expect(pickMotion([1], [1])).toBe(1);
  });
});

describe("MOTIONS", () => {
  it("only points at her 26 gestures (m01 is 0)", () => {
    for (const list of Object.values(MOTIONS)) {
      expect(list.length).toBeGreaterThan(0);
      for (const i of list) expect(i >= 0 && i <= 25).toBe(true);
    }
  });
  it("uses the user's picks for paging and clicks", () => {
    expect(MOTIONS.next).toEqual([7]);
    expect(MOTIONS.head).toEqual([17, 18]);
    expect(MOTIONS.body).toEqual([23, 17]);
  });
  it("gives a tap on her face its own gestures, apart from her head's and body's", () => {
    expect(MOTIONS.face.length).toBeGreaterThan(0);
    for (const i of MOTIONS.face) expect([...MOTIONS.head, ...MOTIONS.body]).not.toContain(i);
  });
});

describe("bustRoom", () => {
  it("fits her bust beside the envelope on a 1366px laptop", () => {
    expect(bustRoom(1366, 912, 16)).toBe(true);
  });
  it("skips her bust on a 1280px screen", () => {
    expect(bustRoom(1280, 912, 16)).toBe(false);
  });
});

describe("whenIdle", () => {
  // Node, like Safari, has no requestIdleCallback: the fallback timer must run it.
  it("runs without requestIdleCallback, and can be cancelled", () => {
    vi.useFakeTimers();
    const ran = vi.fn();
    whenIdle(ran, 1500);
    const cancel = whenIdle(() => ran("cancelled"), 1500);
    cancel();
    vi.advanceTimersByTime(1500);
    expect(ran).toHaveBeenCalledTimes(1);
    expect(ran).not.toHaveBeenCalledWith("cancelled");
    vi.useRealTimers();
  });
});

describe("seenAlpha", () => {
  // The phone bust's fade (quests.css): solid down to 68% of the stage's height, then fading to nothing.
  it("is her own alpha above the fade, and fades out below it", () => {
    expect(seenAlpha(1, 0.5)).toBe(1);
    expect(seenAlpha(0.2, 0.3)).toBeCloseTo(0.2);
    expect(seenAlpha(1, 0.84)).toBeCloseTo(0.5);
    expect(seenAlpha(1, 0.95)).toBeLessThan(0.5);
    expect(seenAlpha(1, 1)).toBe(0);
  });
});
