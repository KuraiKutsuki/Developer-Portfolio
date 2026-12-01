import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import { zest } from "../../data/zest";
import GateIntro from "./GateIntro.astro";

const render = async () => (await AstroContainer.create()).renderToString(GateIntro);
const text = (html: string) => html.replace(/<[^>]*>/g, "").replaceAll("&#39;", "'").replace(/\s+/g, " ");
const q = zest.gateQuestion;
// The stylesheet as text: Vitest serves .css imports (even ?raw) as empty, and there are no Node types.
const css: string = (globalThis as any).process.getBuiltinModule("node:fs").readFileSync("src/styles/gate-intro.css", "utf8");

describe("GateIntro", () => {
  it("is a labelled modal dialog with Yes, No and Skip", async () => {
    const html = await render();
    const root = html.match(/<div[^>]*role="dialog"[^>]*>/)![0];
    expect(root).toContain('aria-modal="true"');
    const label = root.match(/aria-labelledby="([^"]+)"/)![1];
    expect(html).toMatch(new RegExp(`id="${label}"[^>]*>\\s*Notification`));
    // The question describes the dialog.
    const desc = root.match(/aria-describedby="([^"]+)"/)![1];
    expect(html).toMatch(new RegExp(`id="${desc}"[^>]*>\\s*<p class="zest-line`));
    // Yes and No keep the gate's own outlined buttons, not the pages' family 4 ones.
    for (const name of ["Yes", "No", "Skip intro"]) expect(html).toMatch(new RegExp(`<button[^>]*type="button"[^>]*>\\s*${name}\\s*</button>`));
    expect(html).not.toContain("fb-label");
  });

  it("speaks the three Zest lines, with guest and Player's as Keywords", async () => {
    const html = await render();
    expect(text(html)).toContain(q.before + q.guest + q.middle + q.player + q.after);
    expect(html).toContain(`<span class="kw kw-system">${q.guest}</span>`);
    expect(html).toContain(`<span class="kw kw-player">${q.player.replace("'", "&#39;")}</span>`);
    expect(zest.gateError).toBe("[Error. That option is unavailable.]");
    expect(zest.mobileNotice).toBe("[Mobile device detected. Effects reduced.]");
    expect(html).toContain(zest.gateError);
    expect(html).toContain(zest.mobileNotice);
  });

  it("keeps the error region empty until the guest refuses", async () => {
    const html = await render();
    expect(html).toMatch(/<div[^>]*role="alert"[^>]*><\/div>/);
    // The live region stays rendered while empty (a display:none region can drop its alert).
    expect(css).toContain(".zg-error:empty");
    expect(css).not.toMatch(/\.zg-error(:empty)?\s*\{[^}]*display:\s*none/);
    // The error art waits in an inert template, cloned in only while refusing.
    expect(html).toMatch(/<template[^>]*>[\s\S]*?\[Error\. That option is unavailable\.\][\s\S]*?<\/template>/);
  });

  it("shows only under html[data-intro=on]: the root has the gated class and no inline display", async () => {
    const html = await render();
    const root = html.match(/<div[^>]*role="dialog"[^>]*>/)![0];
    expect(root).toMatch(/class="zg"/);
    expect(root).not.toMatch(/style=|\shidden(\s|=|>)/);
  });

  it("switches the intro on before first paint only for a guest who has not seen it", async () => {
    const html = await render();
    const inline = html.match(/<script(?![^>]*type="module")[^>]*>([\s\S]*?)<\/script>/)!;
    expect(html.indexOf(inline[0])).toBeLessThan(html.indexOf('role="dialog"'));
    expect(inline[1]).toContain('localStorage.getItem("zest-intro-seen")');
    expect(inline[1]).toMatch(/dataset\.intro\s*=\s*"on"/);
    expect(inline[1]).not.toMatch(/\bimport\b/);
  });

  it("holds the window closed from the first paint, keyed to the pre-paint attribute, not to a module", () => {
    // Motion: closed until the switch-on (zest-motion's [data-entered]) opens it.
    expect(css).toMatch(/html\[data-intro="on"\]:not\(\[data-motion-level="off"\]\) \.zg-window:not\(\[data-entered\]\)\s*\{\s*clip-path:\s*inset\(50%\)/);
    // Motion Off: no switch-on; the window fades in on its own, in CSS.
    expect(css).toMatch(/html\[data-intro="on"\]\[data-motion-level="off"\] \.zg-window\s*\{\s*animation:\s*zg-fade-in/);
  });
});
