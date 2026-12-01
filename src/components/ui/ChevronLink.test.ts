import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import ChevronLink from "./ChevronLink.astro";

const render = async (props: Record<string, unknown>, label?: string) =>
  (await AstroContainer.create()).renderToString(ChevronLink, { props, slots: label ? { default: label } : {} });

describe("ChevronLink", () => {
  it("points right after its visible label, with a decorative three-chevron arrow", async () => {
    const html = await render({ href: "#quests" }, "View quests");
    expect(html).toMatch(/<a[^>]*href="#quests"/);
    expect(html).toContain("View quests");
    const svg = html.match(/<svg[^>]*>[\s\S]*?<\/svg>/)![0];
    expect(svg).toContain('aria-hidden="true"');
    expect(svg.match(/<path\b/g)).toHaveLength(3);
  });

  it("points down with no visible text, named by its label", async () => {
    const html = await render({ href: "#quests", direction: "down", label: "Next: Quests" });
    expect(html).toMatch(/<a[^>]*aria-label="Next: Quests"/);
    expect(html).toMatch(/class="[^"]*\bchev-down\b/);
    expect(html.replace(/<[^>]*>/g, "").trim()).toBe("");
  });
});
