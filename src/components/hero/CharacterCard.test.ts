import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import portrait from "../../assets/player/portrait.png";
import { player } from "../../data/player";
import { cardThemeCss, cardThemes } from "../../data/card-themes";
import CharacterCard from "./CharacterCard.astro";

const render = async (props: Record<string, unknown> = {}) => {
  const container = await AstroContainer.create();
  return container.renderToString(CharacterCard, {
    props: { ...player, xp: 1300, quests: 3, skills: 7, portrait, ...props },
  });
};

/** The opening tag of the card's root element. */
const rootTag = (html: string) => html.match(/<article[^>]*class="char-card[^>]*>/)![0];
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("CharacterCard", () => {
  it("names the card by the player's name", async () => {
    const html = await render();
    const id = rootTag(html).match(/aria-labelledby="([^"]+)"/)![1];
    expect(html).toMatch(new RegExp(`<h2[^>]*id="${id}"[^>]*>\\s*Asthan Eilexer Patanao\\s*</h2>`));
    expect(await render({ headingLevel: 3 })).toMatch(/<h3[^>]*>\s*Asthan Eilexer Patanao\s*<\/h3>/);
  });

  it("shows rank, stats, award and status as text", async () => {
    const t = text(await render());
    expect(t).toContain("Rank SSS");
    expect(t).toContain("1,300 Power");
    expect(t).toContain("Quests 3");
    expect(t).toContain("Skills 7");
    expect(t).toContain("NASA Space Apps 2026 Grand Champion");
    expect(t).toContain("Open to OJT &amp; internships");
  });

  it("lists each ability with its tag", async () => {
    const dts = (await render()).match(/<dt[^>]*>[\s\S]*?<\/dt>/g)!.map(text);
    expect(dts).toHaveLength(2);
    expect(dts[0]).toContain("Passive Pitcher:");
    expect(dts[1]).toContain("Active Team Lead:");
  });

  it("carries the dizzy loop's URL only when given one", async () => {
    expect(rootTag(await render())).not.toContain("data-dizzy-src");
    expect(rootTag(await render({ dizzy: "/dizzy.webp" }))).toContain('data-dizzy-src="/dizzy.webp"');
  });

  it("hides the back from screen readers", async () => {
    const html = await render();
    const back = html.match(/<div[^>]*class="cc-back"[^>]*>/)![0];
    expect(back).toContain('aria-hidden="true"');
    expect(html).toMatch(/<img[^>]*alt="Asthan Eilexer Patanao"/);
  });

  it("is fully visible without JS", async () => {
    const html = await render();
    expect(html).not.toContain("data-motion");
    expect(html).not.toMatch(/\shidden(\s|=|>)/);
    expect(html).not.toMatch(/opacity:\s*0(?![.\d])/);
  });

  it("holds every card theme's weapon in the orb, and the theme stylesheet shows only the chosen one", async () => {
    const orb = (await render()).match(/<div class="cc-orb"[\s\S]*?<\/div>/)![0];
    const ids = [...orb.matchAll(/data-weapon="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(cardThemes.map((t) => t.id));
    expect(orb).not.toContain("<svg");
    for (const t of cardThemes) expect(cardThemeCss).toContain(`html[data-card-theme="${t.id}"] .cc-weapon[data-weapon="${t.id}"]`);
    expect(cardThemeCss).toContain('html:not([data-card-theme]) .cc-weapon[data-weapon="frost"]');
  });

  it("shows no contact details, phone or address", async () => {
    const html = await render();
    for (const secret of [...Object.values(player.contact), "09063503823", "Tuburan"]) {
      expect(html).not.toContain(secret);
    }
  });
});
