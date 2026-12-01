import { describe, expect, it } from "vitest";
import { resolveSettings, SETTINGS_KEY } from "./settings";

describe("resolveSettings", () => {
  it("defaults to off when the system asks for reduced motion", () => {
    expect(resolveSettings(null, true, false)).toEqual({ motion: "off", cardTheme: "frost", theme: "dark", sound: "off" });
  });

  it("defaults to reduced on phones and full elsewhere", () => {
    expect(resolveSettings(null, false, true).motion).toBe("reduced");
    expect(resolveSettings(null, false, false).motion).toBe("full");
  });

  it("lets a saved choice override the system setting, Full included", () => {
    expect(resolveSettings('{"motion":"full"}', true, true).motion).toBe("full");
  });

  it("keeps the motion default when only a theme is saved", () => {
    expect(resolveSettings('{"cardTheme":"crimson"}', false, false)).toEqual({ motion: "full", cardTheme: "crimson", theme: "dark", sound: "off" });
  });

  it("falls back to defaults on unreadable storage", () => {
    expect(resolveSettings("not json", true, false)).toEqual({ motion: "off", cardTheme: "frost", theme: "dark", sound: "off" });
    expect(resolveSettings("null", false, false)).toEqual({ motion: "full", cardTheme: "frost", theme: "dark", sound: "off" });
  });

  it("ignores unknown values", () => {
    expect(resolveSettings('{"motion":"fast","cardTheme":"neon"}', false, true)).toEqual({ motion: "reduced", cardTheme: "frost", theme: "dark", sound: "off" });
  });

  it("keeps a saved light theme and reads anything else as dark", () => {
    expect(resolveSettings('{"theme":"light"}', false, false).theme).toBe("light");
    expect(resolveSettings('{"theme":"sepia"}', false, false).theme).toBe("dark");
  });

  it("keeps sound on only when saved on", () => {
    expect(resolveSettings('{"sound":"on"}', false, false).sound).toBe("on");
    expect(resolveSettings('{"sound":"loud"}', false, false).sound).toBe("off");
  });

  it("is self-contained, so Base.astro can inline its source", () => {
    const inlined = new Function("return " + resolveSettings.toString())() as typeof resolveSettings;
    expect(inlined('{"cardTheme":"sakura"}', true, false)).toEqual(resolveSettings('{"cardTheme":"sakura"}', true, false));
  });

  it("stores under one key", () => {
    expect(SETTINGS_KEY).toBe("zest-settings");
  });
});
