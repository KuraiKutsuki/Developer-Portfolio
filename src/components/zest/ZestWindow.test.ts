import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import Keyword from "./Keyword.astro";
import ZestWindow from "./ZestWindow.astro";

const render = async (props: Record<string, unknown> = {}) => {
  const container = await AstroContainer.create();
  return container.renderToString(ZestWindow, { props, slots: { default: "<p>Body</p>" } });
};

/** The opening tag of the window's root element. */
const rootTag = (html: string) => html.match(/<(section|div)[^>]*class="zest-window[^>]*>/)![0];

describe("ZestWindow", () => {
  it("renders title as h2 linked by aria-labelledby", async () => {
    const html = await render({ title: "STATUS" });
    const id = rootTag(html).match(/aria-labelledby="([^"]+)"/)![1];
    expect(rootTag(html)).toMatch(/^<section/);
    expect(html).toMatch(new RegExp(`<h2[^>]*id="${id}"[^>]*>\\s*STATUS\\s*</h2>`));
  });

  it("untitled window is a plain div", async () => {
    const html = await render();
    expect(rootTag(html)).toMatch(/^<div[^>]*class="zest-window"/);
    expect(html).not.toContain("<section");
    expect(html).not.toContain("aria-labelledby");
    expect(html).not.toMatch(/<h[1-6]/);
  });

  it("defaults to quiet system tone", async () => {
    expect(rootTag(await render())).toContain('data-tone="system"');
    expect(rootTag(await render())).not.toContain("data-event");
    expect(rootTag(await render({ event: true, tone: "reward" }))).toMatch(/data-tone="reward".*data-event/);
  });

  it("titled windows are popups with a housing; untitled strips are not", async () => {
    const popup = await render({ title: "NOTIFICATION" });
    expect(rootTag(popup)).toContain('data-variant="popup"');
    expect(popup).toContain("zw-housing");
    const strip = await render();
    expect(rootTag(strip)).not.toContain("data-variant");
    expect(strip).not.toContain("zw-housing");
  });

  it("popups show a tone icon by default; icon none hides it", async () => {
    expect(await render({ title: "GROWTH", tone: "growth" })).toMatch(/<svg[^>]*class="zw-icon"[^>]*data-icon="growth"/);
    expect(await render({ title: "NOTICE", icon: "notice", tone: "reward" })).toContain('data-icon="notice"');
    expect(await render({ title: "QUIET", icon: "none" })).not.toContain("zw-icon");
  });

  it("popup housing carries lightning, energy lines and sparks", async () => {
    const html = await render({ title: "NOTIFICATION" });
    expect(html).toContain("zw-trace");
    expect(html).toContain("zw-sigil");
    expect(html).toContain("zw-edges");
    expect(html.match(/class="zw-sub"/g)).toHaveLength(2);
    expect(html.match(/class="zw-shard"/g)!.length).toBeGreaterThanOrEqual(8);
    expect(html).not.toContain("zw-post");
    expect(html.match(/class="zw-spark"/g)).toHaveLength(6);
  });

  it("is fully visible without JS", async () => {
    const tag = rootTag(await render({ title: "STATUS", icon: "notice" }));
    for (const hidden of ["data-motion", "hidden", "opacity:0", "opacity: 0", "aria-hidden"]) {
      expect(tag).not.toContain(hidden);
    }
  });
});

describe("Keyword", () => {
  it("Keyword wraps slot with kind class", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Keyword, { props: { kind: "reward" }, slots: { default: "REWARDS" } });
    expect(html).toMatch(/<span class="kw kw-reward"[^>]*>REWARDS<\/span>/);
  });
});
