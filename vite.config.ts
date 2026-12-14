import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Where the site is served from: "/" by default (the dev server, `npm run
 * build` and the tests). The GitHub Pages workflow sets BASE_PATH to the
 * site's own path there, such as "/cubecode". Always a slash at each end.
 */
export function basePath(value: string | undefined): string {
  const trimmed = (value ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '/' : `/${trimmed}/`;
}

/**
 * A copy of index.html as 404.html. GitHub Pages answers an address it has no
 * file for (such as /cubecode/gallery, when that page is refreshed) with
 * 404.html; being the app itself, it then shows the page the address names.
 */
function notFoundPage(): Plugin {
  let outDir = 'dist';
  return {
    name: 'cubecode:404-page',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, '404.html'));
    },
  };
}

export default defineConfig({
  base: basePath(process.env.BASE_PATH),
  plugins: [react(), notFoundPage()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // three.js in a file of its own: every page with a 3D puzzle fetches it, and it does not change when
          // the site's own code does, so a browser that has it keeps it. (It is still fetched only when a
          // page that draws a puzzle is first opened.)
          groups: [{ name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ }],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
