import { describe, expect, it } from "vitest";
import { heroEntrance } from "./hero-entrance";

describe("heroEntrance", () => {
  it("runs no JS motion under reduced motion (the CSS fade covers it)", () => {
    for (const introOn of [true, false])
      for (const wide of [true, false]) {
        const e = heroEntrance({ reduced: true, introOn, wide, seen: false });
        expect(e.mode).toBe("none");
        expect(e.waitForGate).toBe(false);
      }
  });

  it("waits for the gate and runs the full spin-drop after the intro", () => {
    const e = heroEntrance({ reduced: false, introOn: true, wide: true, seen: false });
    expect(e.mode).toBe("drop-glide");
    expect(e.waitForGate).toBe(true);
    expect(e.durationMs).toBeGreaterThanOrEqual(1200);
    expect(e.durationMs).toBeLessThanOrEqual(1500);
  });

  it("starts at once and runs a shorter spin-drop without the intro", () => {
    const e = heroEntrance({ reduced: false, introOn: false, wide: true, seen: false });
    expect(e.mode).toBe("drop-glide");
    expect(e.waitForGate).toBe(false);
    expect(e.durationMs).toBeGreaterThan(0);
    expect(e.durationMs).toBeLessThanOrEqual(900);
  });

  it("drops in place without the glide on phones", () => {
    for (const introOn of [true, false]) {
      const e = heroEntrance({ reduced: false, introOn, wide: false, seen: false });
      expect(e.mode).toBe("drop");
      expect(e.waitForGate).toBe(introOn);
      expect(e.durationMs).toBeGreaterThan(0);
    }
  });

  it("plays once per session: no motion and no gate wait once it has been seen", () => {
    for (const introOn of [true, false])
      for (const wide of [true, false]) {
        const e = heroEntrance({ reduced: false, introOn, wide, seen: true });
        expect(e.mode).toBe("none");
        expect(e.waitForGate).toBe(false);
      }
  });
});
