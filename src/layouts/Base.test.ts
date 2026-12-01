import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import Base from "./Base.astro";

const render = async () => (await AstroContainer.create()).renderToString(Base, { props: { title: "Test" } });

describe("Base", () => {
  it("sets the motion level, card theme and site theme from a pre-paint script, before any style", async () => {
    const html = await render();
    const head = html.slice(0, html.indexOf("</head>"));
    const script = head.match(/<script(?![^>]*type="module")[^>]*>([\s\S]*?)<\/script>/)!;
    const firstStyle = head.search(/<style|<link[^>]*rel="stylesheet"/);
    if (firstStyle !== -1) expect(head.indexOf(script[0])).toBeLessThan(firstStyle);
    const code = script[1];
    expect(code).toContain('"zest-settings"');
    expect(code).toContain("prefers-reduced-motion: reduce");
    expect(code).toContain("(pointer: coarse) and (max-width: 820px)");
    expect(code).toContain("dataset.motionLevel");
    expect(code).toContain("dataset.cardTheme");
    expect(code).toContain("dataset.theme");
    // Blocked storage (privacy mode) must fall back to defaults, never throw before first paint.
    expect(code).toMatch(/try\s*\{[^}]*localStorage\.getItem/);
    expect(code).not.toMatch(/\bimport\b/);
  });
});
