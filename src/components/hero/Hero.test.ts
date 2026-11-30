import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import Hero from "./Hero.astro";

const render = async () => (await AstroContainer.create()).renderToString(Hero);

describe("Hero", () => {
  it("renders the headline as one h1 sentence", async () => {
    const html = await render();
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1];
    expect(h1.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()).toBe("From idea to AI-powered app.");
    const accents = h1.match(/<span[^>]*class="[^"]*ht-accent[^"]*"[^>]*>([^<]*)<\/span>/g) ?? [];
    expect(accents).toHaveLength(1);
    expect(accents[0]).toContain("AI-powered");
  });

  it("links résumé, contact and quests", async () => {
    const html = await render();
    expect(html).toMatch(/<a[^>]*href="\/resume\.pdf"[^>]*\sdownload/);
    expect(html).toContain('href="mailto:asthanpatanao29@gmail.com"');
    expect(html).toContain('href="#quests"');
  });

  it("never shows the phone or address", async () => {
    const html = await render();
    expect(html).not.toContain("09063503823");
    expect(html).not.toContain("Tuburan");
  });

  it("is fully visible without JS", async () => {
    const html = await render();
    expect(html).not.toContain("data-motion");
    expect(html).not.toMatch(/\shidden(\s|=|>)/);
    expect(html).not.toMatch(/opacity:\s*0(?![.\d])/);
  });

  it("hides the hero for the entrance only from an inline script with motion allowed, and reveals it on its own", async () => {
    const html = await render();
    const inline = html.slice(html.indexOf("</section>")).match(/<script(?![^>]*type="module")[^>]*>([\s\S]*?)<\/script>/)![1];
    expect(inline).toContain("prefers-reduced-motion: reduce");
    expect(inline).toContain("dataset.motion");
    expect(inline).toMatch(/setTimeout[\s\S]*delete hero\.dataset\.motion/);
    expect(inline).not.toMatch(/\bimport\b/);
    // Once per session: a hero whose entrance already played in this tab is never hidden.
    expect(inline).toContain('sessionStorage.getItem("zest-hero-entered")');
  });

  it("keeps the entrance's summoning circle and energy burst inert, inside templates", async () => {
    const html = await render();
    const outside = html.replace(/<template[\s\S]*?<\/template>/g, "");
    expect(html).toMatch(/<template class="hero-sigil-art">[\s\S]*?zw-sigil[\s\S]*?<\/template>/);
    expect(html).toMatch(/<template class="hero-burst-art">\s*<svg[\s\S]*?<path[\s\S]*?<\/template>/);
    expect(outside).not.toContain("zw-sigil");
    expect(outside).not.toContain('viewBox="-100 -100 200 200"');
  });
});
