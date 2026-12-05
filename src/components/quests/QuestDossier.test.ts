import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { getEntry, type CollectionEntry } from "astro:content";
import { describe, expect, it } from "vitest";
import QuestDossier from "./QuestDossier.astro";

const render = async (entry: CollectionEntry<"projects">, id = "d-test") =>
  (await AstroContainer.create()).renderToString(QuestDossier, { props: { id, entry } });
const entry = async (slug: string) => (await getEntry("projects", slug))!;

describe("QuestDossier", () => {
  it("is a dialog named by its title", async () => {
    const html = await render(await entry("pieces-of-home"));
    const dialog = html.match(/<dialog[^>]*>/)![0];
    expect(dialog).toContain('id="d-test"');
    const labelledby = dialog.match(/aria-labelledby="([^"]+)"/)![1];
    expect(html).toMatch(new RegExp(`<h2[^>]*id="${labelledby}"[^>]*>Pieces of Home</h2>`));
  });

  it("has a close button for its own dialog", async () => {
    const html = await render(await entry("pieces-of-home"));
    expect(html).toMatch(/<button[^>]*commandfor="d-test"[^>]*command="close"[^>]*aria-label="Close"|<button[^>]*command="close"[^>]*commandfor="d-test"/);
  });

  it("shows the problem, the solution and my part, skipping a missing one", async () => {
    const plates = (html: string) => [...html.matchAll(/<h3 class="ds-plate"[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]);
    expect(plates(await render(await entry("pieces-of-home")))).toEqual(["Overview", "The problem", "The solution", "My part", "Tech stack", "Links"]);
    const full = await entry("pieces-of-home");
    const { problem: _problem, ...rest } = full.data.chapters!;
    const html = await render({ ...full, data: { ...full.data, chapters: rest } });
    expect(plates(html)).not.toContain("The problem");
    expect(plates(html)).toContain("The solution");
  });

  it("reads the rank aloud, and shows no XP (dropped 2026-12-05)", async () => {
    const html = await render(await entry("pieces-of-home"));
    expect(html).toContain('<p class="sr-only">Rank S</p>');
    expect(html).not.toMatch(/\bXP\b/);
  });

  it("opens its links in a new tab and says so; GitHub only with a repo", async () => {
    const html = await render(await entry("pieces-of-home"));
    const links = html.match(/<a [^>]*href="https:[^"]+"[^>]*>[\s\S]*?<\/a>/g)!;
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toContain('target="_blank"');
      expect(link).toContain('rel="noopener"');
      expect(link).toMatch(/<span class="sr-only">[^<]*opens in a new tab<\/span>/);
    }
    expect(links.join("")).toContain("GitHub");

    const saro = await render(await entry("saro"));
    expect(saro).toContain("Live site");
    expect(saro).not.toContain("GitHub");
  });

  it("shows no image and no links for the Vendor portal", async () => {
    const html = await render(await entry("vendor-portal"));
    expect(html).not.toContain("<img");
    expect(html).not.toMatch(/<a [^>]*href=/);
  });

  it("dates by month and year only", async () => {
    const html = await render(await entry("vendor-portal"));
    expect(html).toContain("July 2026");
  });
});
