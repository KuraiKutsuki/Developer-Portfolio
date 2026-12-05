import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import QuestCard from "./QuestCard.astro";

const render = async (props: Record<string, unknown> = {}) => {
  const container = await AstroContainer.create();
  return container.renderToString(QuestCard, {
    props: { title: "Portfolio System", rank: "A", status: "cleared", skills: ["Astro", "Tailwind"], brief: "A brief.", ...props },
    slots: { icon: "<svg data-test-icon></svg>" },
  });
};

/** The opening tag of the card's root element. */
const rootTag = (html: string) => html.match(/<article[^>]*class="quest-card[^>]*>/)![0];

describe("QuestCard", () => {
  it("names the article by its title heading, linked when there is an href", async () => {
    const html = await render({ href: "/projects/portfolio" });
    const id = rootTag(html).match(/aria-labelledby="([^"]+)"/)![1];
    expect(html).toMatch(new RegExp(`<h2[^>]*id="${id}"[^>]*><a class="qc-link" href="/projects/portfolio">Portfolio System</a></h2>`));
    expect(await render({ headingLevel: 3 })).toMatch(/<h3[^>]*class="qc-title"[^>]*>Portfolio System<\/h3>/);
  });

  it("reads the rank, and shows no XP (dropped 2026-12-05)", async () => {
    const html = await render();
    expect(html).toContain('<span class="sr-only">Rank A</span>');
    expect(html).not.toMatch(/XP/);
  });

  it("puts the month and year cleared in the status chip, in UTC; none while in progress", async () => {
    const chip = (await render({ date: new Date("2026-11-01") })).match(/<p class="qc-status"[^>]*>[\s\S]*?<\/p>/)![0];
    expect(chip).toMatch(/Cleared[\s\S]*<time datetime="2026-11"[^>]*>Nov 2026<\/time>/);
    expect(await render({ date: new Date("2026-11-01"), status: "in-progress" })).not.toContain("qc-date");
  });

  it("names its status: Cleared or In progress", async () => {
    expect(await render()).toContain(">Cleared<");
    expect(await render({ status: "in-progress" })).toContain(">In progress<");
  });

  it("keeps the magnifier out of the tab order and the accessibility tree, and only with an href", async () => {
    expect(await render()).not.toContain("qc-open");
    const open = (await render({ href: "/p" })).match(/<a class="qc-open"[^>]*>/)![0];
    expect(open).toContain('tabindex="-1"');
    expect(open).toContain('aria-hidden="true"');
  });

  it("falls back to the icon slot when there is no cover", async () => {
    expect(await render()).toMatch(/<span class="qc-art-empty"[^>]*aria-hidden="true"[^>]*>[\s\S]*<svg data-test-icon/);
  });

  it("lists skills and facts, and omits the facts list when there are none", async () => {
    const html = await render({ facts: [["Role", "Solo build"]] });
    expect(html).toMatch(/<ul class="qc-skills"[^>]*aria-label="Skills"[^>]*>\s*<li>Astro<\/li>\s*<li>Tailwind<\/li>/);
    expect(html).toMatch(/<dt>Role<\/dt>\s*<dd>Solo build<\/dd>/);
    expect(await render({ facts: [] })).not.toContain("qc-facts");
  });

  it("opens a dossier from a title button, with a hidden magnifier twin", async () => {
    const html = await render({ dossier: "d-x" });
    const title = html.match(/<h2[^>]*class="qc-title"[^>]*>([\s\S]*?)<\/h2>/)![1];
    expect(title).toMatch(/^<button[^>]*class="qc-link"/);
    expect(title).toContain('commandfor="d-x"');
    expect(title).toContain('command="show-modal"');
    expect(title).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain('<a class="qc-link"');
    const open = html.match(/<button[^>]*class="qc-open"[^>]*>/)![0];
    expect(open).toContain('commandfor="d-x"');
    expect(open).toContain('tabindex="-1"');
    expect(open).toContain('aria-hidden="true"');
  });

  it("is fully visible without JS", async () => {
    const root = rootTag(await render());
    expect(root).not.toContain("data-motion");
    expect(root).not.toMatch(/\shidden/);
    expect(root).not.toMatch(/opacity:\s*0/);
  });
});
