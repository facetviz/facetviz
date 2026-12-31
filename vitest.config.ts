import { defineConfig } from 'vitest/config';

// West of UTC, where a date read as midnight UTC shows the day before. Set TZ to
// run the tests in another zone.
process.env.TZ ??= 'America/New_York';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.test.ts'],
  },
});
