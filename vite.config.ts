import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
	// BASE_PATH is the path the site is served under, such as /dictionarythm on GitHub Pages. It is empty at the root of a domain.
	const base = (loadEnv(mode, '.', 'BASE_').BASE_PATH ?? '') as '' | `/${string}`;
	return {
		plugins: [sveltekit({ adapter: adapter(), paths: { base } })],
		test: { include: ['tests/**/*.test.ts'] }
	};
});
