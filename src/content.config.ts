import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { RANKS } from "./lib/leveling";

// Links end up in href attributes, so only web URLs pass.
const webUrl = z.url({ protocol: /^https?$/ }).optional();

const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    rank: z.enum(RANKS),
    status: z.enum(["cleared", "in-progress"]),
    date: z.coerce.date(),
    skills: z.array(z.string()).min(1),
    repo: webUrl,
    live: webUrl,
    placeholder: z.boolean().default(false),
  }),
});

export const collections = { projects };
