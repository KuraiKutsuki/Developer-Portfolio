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
        // The dossier's chapters #02–#05; a missing one is skipped.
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
