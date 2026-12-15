import { rename, rmdir } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkDisplayMath from './src/config/remarkDisplayMath.mjs';
import remarkMath from 'remark-math';
import remarkWikiLinks from './src/config/remarkWikiLinks.mjs';

export default defineConfig({
	integrations: [{
		name: 'private-studio',
		hooks: {
			'astro:build:done': async ({ dir }) => {
				// Only the Worker may return the editor, never the public asset binding.
				await rename(new URL('studio/index.html', dir), new URL('./.astro/studio.html', import.meta.url));
				await rmdir(new URL('studio/', dir));
			},
		},
	}],
	markdown: {
		remarkPlugins: [remarkMath, remarkDisplayMath, remarkWikiLinks],
		rehypePlugins: [rehypeKatex],
	},
});
