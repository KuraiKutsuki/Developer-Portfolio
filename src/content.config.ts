import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { RANKS } from "./lib/leveling";

// Links end up in href attributes, so only web URLs pass.
const webUrl = z.url({ protocol: /^https?$/ }).optional();

const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        subtitle: z.string(),
        summary: z.string(),
        rank: z.enum(RANKS),
        status: z.enum(["cleared", "in-progress"]),
        date: z.coerce.date(),
        role: z.string(),
        team: z.string().optional(),
        result: z.string().optional(),
        skills: z.array(z.string()).min(1),
        cover: image().optional(),
        coverAlt: z.string().optional(),
        // The cover's focus point ("x% y%"), kept in view when a tall card crops a wide cover.
        coverPosition: z
          .string()
          .regex(/^\d{1,3}% \d{1,3}%$/)
          .optional(),
        // Yuzu, the Quests guide, says `guideLine` on hover or focus and `dossierLine` in the dossier.
        guideLine: z.string().min(1),
        dossierLine: z.string().min(1),
        // Their voice clips, once recorded: paths in Yuzu's assets project (PUBLIC_GUIDE_URL), e.g. "voice/saro.mp3".
        guideVoice: z.string().min(1).optional(),
        dossierVoice: z.string().min(1).optional(),
        // The dossier shows `problem` (The problem), `built` (The solution) and `part` (My part), skipping a
        // missing one; `outcome` is kept for the later case study.
        chapters: z
          .object({ problem: z.string(), built: z.string(), part: z.string(), outcome: z.string() })
          .partial()
          .optional(),
        repo: webUrl,
        live: webUrl,
        placeholder: z.boolean().default(false),
      })
      .refine((p) => !p.cover || p.coverAlt, { message: "coverAlt is required when cover is set", path: ["coverAlt"] }),
});

export const collections = { projects };
