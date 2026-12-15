import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    permalink: z.string().optional(), // the address of the article, set in the dashboard
    seoTitle: z.string().optional(), // title shown on Google, if different from the article heading
    description: z.string(),
    image: z.string().optional(),
    category: z.string(),
    specialty: z.string().optional(),
    date: z.coerce.date(),
    reviewed: z.coerce.date().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
