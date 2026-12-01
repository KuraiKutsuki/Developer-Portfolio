import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import FrameButton from "./FrameButton.astro";

const render = async (props: Record<string, unknown>, label = "Résumé") =>
  (await AstroContainer.create()).renderToString(FrameButton, { props, slots: { default: label } });

describe("FrameButton", () => {
  it("renders a link with its variant, size, label and two decorative frame pieces", async () => {
    const html = await render({ href: "/resume.pdf", download: true, variant: "primary" });
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]*href="\/resume\.pdf"[^>]*\sdownload/);
    expect(html).toMatch(/<a[^>]*class="[^"]*\bfb fb-primary fb-md\b/);
    expect(html).toMatch(/<span class="fb-label">Résumé<\/span>/);
    const pieces = html.match(/<span[^>]*class="fb-piece[^"]*"[^>]*>/g) ?? [];
    expect(pieces).toHaveLength(2);
    for (const p of pieces) expect(p).toContain('aria-hidden="true"');
  });

  it("renders a button of type button without href, secondary by default", async () => {
    const html = await render({}, "Contact");
    expect(html).toMatch(/<button[^>]*type="button"/);
    expect(html).toMatch(/class="[^"]*\bfb fb-secondary fb-md\b/);
    expect(html).not.toMatch(/<a\b/);
  });

  it("passes extra classes and attributes through", async () => {
    const html = await render({ size: "sm", class: "zg-btn zg-yes", "data-x": "1" }, "Yes");
    expect(html).toMatch(/<button[^>]*class="fb fb-secondary fb-sm zg-btn zg-yes"/);
    expect(html).toContain('data-x="1"');
  });
});
