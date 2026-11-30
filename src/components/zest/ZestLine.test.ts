import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import ZestLine from "./ZestLine.astro";

const line = "[Status check complete. The Player is Lv. 5.]";

describe("ZestLine", () => {
  it("ZestLine gives screen readers the full sentence once", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ZestLine, { props: { text: line } });
    expect(html).toMatch(/^<p class="zest-line font-mono/);
    const srOnly = [...html.matchAll(/<span class="sr-only">([^<]*)<\/span>/g)];
    expect(srOnly).toHaveLength(1);
    expect(srOnly[0][1]).toBe(line);
    expect(html).toMatch(/<span aria-hidden="true" data-zest-type>([^<]+)<\/span>/);
    expect(html.match(/<span aria-hidden="true" data-zest-type>([^<]+)<\/span>/)![1]).toBe(line);
    expect(html).not.toContain("aria-live");
  });

  it("slot content (with keywords) goes in both spans", async () => {
    const container = await AstroContainer.create();
    const kw = '<span class="kw kw-player">Player</span>';
    const html = await container.renderToString(ZestLine, { slots: { default: `[The ${kw} is here.]` } });
    expect(html).toContain(`<span class="sr-only">[The ${kw} is here.]</span>`);
    expect(html).toContain(`<span aria-hidden="true" data-zest-type>[The ${kw} is here.]</span>`);
  });
});
