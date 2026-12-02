import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import NavBar from "./NavBar.astro";

const render = async () => (await AstroContainer.create()).renderToString(NavBar);

describe("NavBar", () => {
  it("is a navigation landmark labelled Sections", async () => {
    const html = await render();
    expect(html).toMatch(/<header[^>]*class="nav"/);
    expect(html).toMatch(/<nav[^>]*aria-label="Sections"/);
  });

  it("links the top of home (with the Player's name), then the five sections in order", async () => {
    const html = await render();
    expect(html).toMatch(/<a[^>]*class="nav-mark"[^>]*href="\/#top"[^>]*>[\s\S]*?<span class="nav-name"[^>]*>Asthan Patanao<\/span>[\s\S]*?<span class="nav-role"[^>]*>Full Stack Developer<\/span>[\s\S]*?<\/a>/);
    const tabs = [...html.matchAll(/<a[^>]*class="nav-tab"[^>]*href="([^"]+)"[^>]*>[\s\S]*?<span class="nav-roll"[^>]*><span[^>]*>([^<]+)<\/span><span aria-hidden="true"[^>]*>\2<\/span><\/span>\s*<\/a>/g)].map((m) => [m[1], m[2]]);
    expect(tabs).toEqual([
      ["/#quests", "Projects"],
      ["/#titles", "Awards"],
      ["/#guild", "Experience"],
      ["/#skills", "Skills"],
      ["/#contact", "Contact"],
    ]);
  });

  it("renders no dead controls without JS: the theme switch and the gear start hidden", async () => {
    const html = await render();
    const theme = html.match(/<button[^>]*class="nav-icon nav-theme"[^>]*>/)![0];
    expect(theme).toMatch(/\shidden(\s|>|=)/);
    expect(theme).toContain('aria-pressed="false"');
    expect(theme).toContain('aria-label="Light theme"');
    const gear = html.match(/<button[^>]*class="nav-icon nav-gear"[^>]*>/)![0];
    expect(gear).toMatch(/\shidden(\s|>|=)/);
    expect(gear).toContain('aria-expanded="false"');
    expect(gear).toContain('aria-label="Settings"');
    const menu = html.match(/<button[^>]*class="nav-menu"[^>]*>/)![0];
    expect(menu).toContain('aria-controls="nav-list"');
    expect(html).toMatch(/<ul[^>]*id="nav-list"/);
  });

  it("shows the phone menu button only with JS, keyed to the pre-paint attribute so nothing flashes", () => {
    // The stylesheet as text, as GateIntro.test.ts reads it (no Node types in this project).
    const css: string = (globalThis as any).process.getBuiltinModule("node:fs").readFileSync("src/styles/nav.css", "utf8");
    expect(css).toMatch(/\.nav-menu\s*\{[^}]*display:\s*none/);
    expect(css).toMatch(/html\[data-motion-level\] \.nav-menu\s*\{[^}]*display:\s*flex/);
    expect(css).toMatch(/html\[data-motion-level\] \.nav-list\s*\{[^}]*display:\s*none/);
    // Without JS the phone bar sits in the page flow, its links wrapping, never over the hero.
    expect(css).toMatch(/html:not\(\[data-motion-level\]\) \.nav\s*\{[^}]*position:\s*static/);
  });

  it("marks no tab current at first (the hero has none)", async () => {
    expect(await render()).not.toContain("aria-current");
  });
});
