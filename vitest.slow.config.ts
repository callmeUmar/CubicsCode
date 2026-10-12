import { defineConfig } from 'vitest/config';

// `npm run test:slow`: the exhaustive checks, kept out of `npm test` so that it stays quick.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.slow.ts'],
    testTimeout: 600_000,
  },
});
