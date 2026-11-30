import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import { levelProgress } from "../../lib/leveling";
import XpBar from "./XpBar.astro";

const render = async (xp: number) => {
  const container = await AstroContainer.create();
  return container.renderToString(XpBar, { props: { progress: levelProgress(xp) } });
};

describe("XpBar", () => {
  it("XpBar exposes progress", async () => {
    const html = await render(1300);
    const bar = html.match(/<[^>]*role="progressbar"[^>]*>/)![0];
    expect(bar).toContain('aria-label="Experience to next level"');
    expect(bar).toContain('aria-valuemin="0"');
    expect(bar).toContain('aria-valuemax="352"');
    expect(bar).toContain('aria-valuenow="182"');
    expect(bar).toMatch(/style="[^"]*--fill: 51\.7%/);
    expect(html).toContain("XP 1,300 / 1,470");
  });

  it("starts empty at 0 XP", async () => {
    const html = await render(0);
    expect(html).toContain('aria-valuenow="0"');
    expect(html).toContain("--fill: 0.0%");
    expect(html).toContain("XP 0 / 283");
  });
});
