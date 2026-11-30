# Asthan Patanao — Developer Portfolio

My personal portfolio site, built as a game "System" screen: a guest is let through a gate and handed the Player's records.

> [!NOTE]
> This site is still being built, one section at a time. The hero section is done. The projects and skills sections come next, and the project entries in `src/content/projects/` are placeholders for now. The site goes live once every section is finished.

## What This Does

The site presents me as the Player in a leveling game. A System named Zest speaks in short bracketed lines, and every stat on the page comes from real work:

- **The leveling is real.** Each project file has a rank that gives XP. Total XP sets my level, and a skill's level is the number of cleared projects that use it. Adding a project levels the page up. None of these numbers are typed by hand.
- **A gate intro on the first visit.** Zest asks the guest to enter. Yes opens a red energy gate (a small WebGL shader) and zooms into the hero; No gets a short glitch and a second chance. It plays once per visitor, Skip and Esc end it at once, and returning visitors go straight to the content.
- **A character card you can pick up.** The hero card tilts toward the cursor, spins when dragged, flips on click and gets dizzy after a hard spin.

The content always comes first: every page reads fine with JavaScript off, and reduced-motion settings swap the effects for plain fades.

## Tech Stack

- **Framework:** [Astro 7](https://astro.build), static output with no client framework on the home page
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com) plus plain CSS for the components
- **Motion:** [Anime.js v4](https://animejs.com) for the timelines, and one hand-written WebGL fragment shader for the gate
- **Content:** Astro content collections (one Markdown file per project)
- **Tests:** [Vitest](https://vitest.dev) with Astro's Container API
- **Hosting:** Vercel (`@astrojs/vercel`)

## Getting Started

Needs Node.js 22.23.4 or later.

```bash
git clone https://github.com/KuraiKutsuki/Developer-Portfolio.git
cd Developer-Portfolio
npm install
npm run dev
```

Then open the local URL Astro prints (usually `http://localhost:4321`).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve the built site |
| `npm run check` | Type-check with `astro check` |
| `npm test` | Run the tests once |

## How It Works

- `src/content/projects/` holds one Markdown file per project, with its rank, skills and status in the frontmatter.
- `src/lib/leveling.ts` turns those into XP, the Player's level and each skill's level at build time.
- `src/data/` holds the hand-written copy: the hero text, the Player's card and every Zest line.
- `src/components/` has the page pieces (hero, character card, gate intro, Zest windows, record and quest cards), and `src/scripts/` has the motion that runs on top of them.

## Contact

- GitHub: [@KuraiKutsuki](https://github.com/KuraiKutsuki)
- LinkedIn: [Asthan Patanao](https://www.linkedin.com/in/asthan-patanao-437a07372/)
- Email: [asthanpatanao29@gmail.com](mailto:asthanpatanao29@gmail.com)
