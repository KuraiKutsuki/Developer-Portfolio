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
    expect(html).toContain('href="mailto:asthanpatanao29@gmail.com"');
    expect(html).toContain('href="#quests"');
  });

  it("opens the résumé PDF in a new tab and says so", async () => {
    const html = await render();
    const link = html.match(/<a[^>]*href="\/resume\.pdf"[^>]*>[\s\S]*?<\/a>/)![0];
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener"');
    expect(link).not.toMatch(/\sdownload/);
    expect(link).toContain("PDF");
    expect(link).toMatch(/<span class="sr-only">[^<]*opens in a new tab<\/span>/);
  });

  it("names the mail button by what it does, with no address line", async () => {
    const html = await render();
    expect(html).toMatch(/<a[^>]*href="mailto:[^"]*"[^>]*>\s*<span class="fb-label">Email Me<\/span>/);
    expect(html).not.toContain("hero-email");
  });

  it("describes the work in general terms, without naming the city", async () => {
    const desc = (await render()).match(/<p class="hero-desc"[^>]*>([\s\S]*?)<\/p>/)![1];
    expect(desc).not.toContain("Ligao");
    expect(desc).toContain("emergency reporting line");
  });

  it("uses the family 4 buttons and chevron links, with a next-section cue to Quests", async () => {
    const html = await render();
    // The résumé is the Player's own record: its hover is tangerine (an Owner Rule exception).
    expect(html).toMatch(/<a[^>]*href="\/resume\.pdf"[^>]*class="fb fb-primary fb-md fb-player"/);
    expect(html).toMatch(/<a[^>]*href="mailto:[^"]*"[^>]*class="fb fb-secondary fb-md"/);
    expect(html).toMatch(/<a[^>]*href="#quests"[^>]*class="chev chev-right"[^>]*>\s*View Projects/);
    expect(html).toMatch(/<a[^>]*href="#quests"[^>]*class="chev chev-down[^"]*"[^>]*aria-label="Next: Quests"/);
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

  it("hides the hero for the entrance only from an inline script at the Full motion level, and reveals it on its own", async () => {
    const html = await render();
    const inline = html.slice(html.indexOf("</section>")).match(/<script(?![^>]*type="module")[^>]*>([\s\S]*?)<\/script>/)![1];
    expect(inline).toMatch(/dataset\.motionLevel !== "full"\) return/);
    expect(inline).toContain("dataset.motion");
    expect(inline).toMatch(/setTimeout[\s\S]*delete hero\.dataset\.motion/);
    // The nav stays hidden while the entrance is armed; the fallback lifts that too.
    expect(inline).toMatch(/documentElement\.dataset\.heroEntering = ""/);
    expect(inline).toMatch(/setTimeout[\s\S]*delete document\.documentElement\.dataset\.heroEntering/);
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
