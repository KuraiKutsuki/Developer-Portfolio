import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import SettingsPanel from "./SettingsPanel.astro";

const render = async () => (await AstroContainer.create()).renderToString(SettingsPanel);

describe("SettingsPanel", () => {
  it("is a dialog named by its SETTINGS heading", async () => {
    const html = await render();
    expect(html).toMatch(/<dialog[^>]*id="settings"[^>]*aria-labelledby="settings-title"/);
    expect(html).toMatch(/id="settings-title"[^>]*>Settings</);
  });

  it("has a close button named Close settings", async () => {
    expect(await render()).toMatch(/<button[^>]*aria-label="Close settings"/);
  });

  it("offers Motion as Off, Reduced, Full", async () => {
    const html = await render();
    const values = [...html.matchAll(/<input[^>]*name="motion"[^>]*value="([^"]+)"/g)].map((m) => m[1]);
    expect(values).toEqual(["off", "reduced", "full"]);
  });

  it("offers the six card themes, each named", async () => {
    const html = await render();
    const names = [...html.matchAll(/<input[^>]*name="card-theme"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(names).toEqual(["Celestial Frost", "Arcane Violet", "Crimson Eclipse", "Gilded Abyss", "Emerald Phantom", "Sakura Void"]);
    expect(html).toContain('class="settings-mini"');
  });

  it("offers Sound FX as Off, On", async () => {
    const html = await render();
    const values = [...html.matchAll(/<input[^>]*name="sound"[^>]*value="([^"]+)"/g)].map((m) => m[1]);
    expect(values).toEqual(["off", "on"]);
  });

  it("has Replay intro and Reset to defaults", async () => {
    const html = await render();
    expect(html).toMatch(/<button[^>]*class="fb[^"]*settings-replay[^"]*"[\s\S]*?Replay intro/);
    expect(html).toMatch(/<button[^>]*class="settings-reset"[^>]*>\s*Reset to defaults/);
  });
});
