import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blogSchema = z.object({
	title: z.string().default(''),
	description: z.string().default(''),
	pubDate: z.date().default(new Date('1970-01-01')),
	updatedDate: z.date().optional(),
	tags: z.array(z.string()).default([]),
	platformLinks: z.array(z.object({
		label: z.string().trim().min(1),
		url: z.string().url().refine((url) => /^https?:\/\//i.test(url), 'Use an HTTP or HTTPS URL'),
	})).optional(),
	cover: z.string().optional(),
	draft: z.boolean().default(false),
});

const blog = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
	schema: blogSchema,
});


const projects = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
	schema: z.object({
		lang: z.enum(['zh', 'en']).default('zh'),
		title: z.string(),
		description: z.string(),
		date: z.date(),
		tags: z.array(z.string()).default([]),
		role: z.string(),
		url: z.string().url().optional(),
		repo: z.string().url().optional(),
		featured: z.boolean().default(false),
	}),
});

export const collections = { blog, projects };
