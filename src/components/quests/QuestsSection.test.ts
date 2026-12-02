import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import QuestsSection from "./QuestsSection.astro";

const render = async () => (await AstroContainer.create()).renderToString(QuestsSection);
/** The section without its dossiers (each a dialog with its own h2). */
const board = async () => (await render()).replace(/<dialog[\s\S]*?<\/dialog>/g, "");
const text = (html: string) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

describe("QuestsSection", () => {
  it("is the #quests section, named by one h2", async () => {
    const html = await board();
    expect(html).toMatch(/<section[^>]*id="quests"[^>]*aria-labelledby="qs-title"/);
    const h2s = html.match(/<h2[^>]*>[\s\S]*?<\/h2>/g)!;
    expect(h2s).toHaveLength(1);
    expect(h2s[0]).toContain('id="qs-title"');
    expect(text(h2s[0])).toBe("Cleared Quests (Projects)");
  });

  it("renders all six quests in questOrder", async () => {
    const html = await render();
    const titles = [...html.matchAll(/<h3[^>]*class="qc-title"[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => text(m[1]));
    expect(titles).toEqual([
      "Pieces of Home",
      "MerkadoGO",
      "MerkadoGo Web",
      "SARO",
      "Ligao City Vendor Search Portal",
      "BayaniLink",
    ]);
    expect(html.match(/<article[^>]*class="quest-card"/g)).toHaveLength(6);
    expect([...html.matchAll(/data-quest-index="(\d)"/g)].map((m) => m[1])).toEqual(["0", "1", "2", "3", "4", "5"]);
  });

  it("hides the paging controls until script shows them", async () => {
    const html = await render();
    expect(html).toMatch(/<div[^>]*class="qs-controls"[^>]*hidden/);
    // Not a toggle: its label names the action ("Show all" / "Show fewer"), so no aria-pressed.
    expect(html).toMatch(/<button[^>]*class="[^"]*qs-all[^"]*"[^>]*>\s*<span class="fb-label">Show all<\/span>/);
    expect(html).not.toContain("aria-pressed");
    expect(html).toContain("Next quests");
  });

  it("has an empty polite status and a decorative bust", async () => {
    const html = await render();
    expect(html).toMatch(/<p[^>]*class="qs-status sr-only"[^>]*role="status"[^>]*>\s*<\/p>/);
    // Astro writes an empty alt as a bare `alt`, which HTML reads as alt="".
    const bust = html.match(/<img[^>]*class="qs-bust"[^>]*>/)![0];
    expect(bust).toMatch(/\salt(="")?[\s>]/);
  });

  it("never hides a card in markup and never links a card to a live site", async () => {
    const cards = (await board()).match(/<ul class="qs-cards"[\s\S]*<\/ul>/)![0];
    expect(cards).not.toMatch(/\shidden[\s>=]/);
    expect(cards).not.toMatch(/opacity:\s*0/);
    expect(cards).not.toMatch(/href="https?:/);
  });

  it("gives every card its own dossier", async () => {
    const html = await render();
    const targets = [...html.matchAll(/class="qc-link"[^>]*commandfor="([^"]+)"/g)].map((m) => m[1]);
    expect(targets).toHaveLength(6);
    for (const id of targets) expect(html).toMatch(new RegExp(`<dialog[^>]*id="${id}"`));
  });
});
