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

  it("has an empty polite status", async () => {
    const html = await render();
    expect(html).toMatch(/<p[^>]*class="qs-status sr-only"[^>]*role="status"[^>]*>\s*<\/p>/);
  });

  it("introduces Yuzu in the bubble", async () => {
    const bubble = text((await board()).match(/<p[^>]*class="qs-bubble"[^>]*>[\s\S]*?<\/p>/)![0]);
    expect(bubble).toContain("Yuzu");
    expect(bubble).not.toContain("Haru");
  });

  it("gives every card a hover line and a dossier line", async () => {
    const lis = (await board()).match(/<li[^>]*data-quest-index[^>]*>/g)!;
    expect(lis).toHaveLength(6);
    for (const li of lis) {
      expect(li).toMatch(/data-guide-line="[^"]+"/);
      expect(li).toMatch(/data-dossier-line="[^"]+"/);
    }
  });

  it("shows her still, decorative", async () => {
    const host = (await board()).match(/<div[^>]*class="qs-host"[^>]*>[\s\S]*?<\/div>/)![0];
    const still = host.match(/<img[^>]*class="qs-still"[^>]*>/)![0];
    // Astro writes an empty alt as a bare `alt`, which HTML reads as alt="".
    expect(still).toMatch(/\salt(="")?[\s>]/);
    expect(still).toMatch(/src="[^"]*haru\/still\.webp"/);
  });

  it("hides her loading wait from screen readers, with the trace filter it names", async () => {
    const html = await board();
    expect(html).toMatch(/<p[^>]*class="qs-summon"[^>]*aria-hidden="true"[^>]*>\[Summoning the guide…\]<\/p>/);
    const desk = html.match(/<div[^>]*class="qs-desk"[^>]*>[\s\S]*?<\/svg>/)![0];
    expect(desk).toContain('aria-hidden="true"');
    expect(desk).toMatch(/qs-sign-head">Back in a moment!<\/span>/);
    expect(desk).toMatch(/qs-sign-note">Guild reception<\/span>/);
    expect(html).toMatch(/<filter[^>]*id="qs-trace"/);
  });

  it("keeps each cover's focus point in view", async () => {
    const card = (await board()).match(/<article[^>]*id="q-pieces-of-home"[\s\S]*?<\/article>/)![0];
    expect(card).toMatch(/<img[^>]*style="object-position:\s*74% 0%"/);
  });

  it("ships the section's lines as JSON", async () => {
    const json = (await render()).match(/<script type="application\/json" id="qs-lines">([\s\S]*?)<\/script>/)![1];
    const lines = JSON.parse(json);
    expect(lines.welcome).toEqual(expect.any(String));
    for (const list of [lines.idle, lines.next, lines.clickHead, lines.clickFace, lines.clickBody]) expect(list.length).toBeGreaterThan(0);
    expect(lines.voice).toEqual(expect.any(Object)); // voice clips by line text, filled as recordings arrive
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
