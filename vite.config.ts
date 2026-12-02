import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
