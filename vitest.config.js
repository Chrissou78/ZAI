import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    // The DB tests share one database; run files one after another.
    fileParallelism: false,
  },
});
