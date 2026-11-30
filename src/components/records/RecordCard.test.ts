import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import RankBadge from "./RankBadge.astro";
import RecordCard from "./RecordCard.astro";

const render = async (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) => {
  const container = await AstroContainer.create();
  return container.renderToString(RecordCard, {
    props: { title: "Quests Cleared", ...props },
    slots: { default: "<p>Body</p>", ...slots },
  });
};

/** The opening tag of the card's root element. */
const rootTag = (html: string) => html.match(/<section[^>]*class="record-card[^>]*>/)![0];

describe("RecordCard", () => {
  it("renders title as heading linked by aria-labelledby", async () => {
    const html = await render();
    const id = rootTag(html).match(/aria-labelledby="([^"]+)"/)![1];
    expect(html).toMatch(new RegExp(`<h2[^>]*id="${id}"[^>]*>\\s*Quests Cleared\\s*</h2>`));
    expect(await render({ headingLevel: 1 })).toMatch(/<h1[^>]*class="rc-title"[^>]*>\s*Quests Cleared\s*<\/h1>/);
  });

  it("omits badge and foot when their slots are empty", async () => {
    const html = await render();
    expect(html).not.toContain("rc-hex");
    expect(html).not.toContain("rc-foot");
  });

  it("renders the badge slot inside the hexagon", async () => {
    const html = await render({}, { badge: "<svg data-test-badge></svg>" });
    expect(html).toMatch(/<span[^>]*class="rc-hex"[^>]*aria-hidden="true"[^>]*>\s*<svg data-test-badge/);
  });

  it("renders foot with its label", async () => {
    const html = await render({ footLabel: "Gained" }, { foot: "<p>Frontend +1</p>" });
    const foot = html.slice(html.indexOf('class="rc-foot"'));
    expect(foot).toContain("Gained");
    expect(foot).toContain("Frontend +1");
  });

  it("is fully visible without JS", async () => {
    const root = rootTag(await render({}, { foot: "<p>x</p>", badge: "<svg></svg>" }));
    expect(root).not.toContain("data-motion");
    expect(root).not.toMatch(/\shidden/);
    expect(root).not.toMatch(/opacity:\s*0/);
  });
});

describe("RankBadge", () => {
  const renderRank = async (rank: string) => {
    const container = await AstroContainer.create();
    return container.renderToString(RankBadge, { props: { rank } });
  };

  it.each([
    ["E", "50"],
    ["D", "100"],
    ["C", "200"],
    ["B", "400"],
    ["A", "700"],
    ["S", "1,000"],
  ])('rank %s reads as "Rank %s, %s XP" once, with the letter hidden', async (rank, xp) => {
    const html = await renderRank(rank);
    expect(html).toMatch(/<span[^>]*class="rank-badge"/);
    // Screen readers get one sentence; the visual letter and XP are hidden from them.
    expect(html).toContain(`<span class="sr-only">Rank ${rank}, ${xp} XP</span>`);
    expect(html).toMatch(/<span[^>]*aria-hidden="true"[^>]*><span class="rb-letter">/);
    const visible = html.replace(/<span class="sr-only">[^<]*<\/span>/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    expect(visible).toBe(`${rank} ${xp} XP`);
  });

  it("can leave the XP out (the quest card shows it elsewhere)", async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(RankBadge, { props: { rank: "A", showXp: false } });
    expect(html).toContain('<span class="sr-only">Rank A</span>');
    expect(html).not.toContain("XP");
  });
});
