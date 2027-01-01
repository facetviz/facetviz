import { expect, it } from 'vitest';
import { TYPE_TO_EXAMPLE } from '../docs/examples-data.js';
import { QUESTIONS } from '../docs/chart-guide.js';

interface Chart { name: string; types: string[]; use: string; avoid: string }
const charts = (QUESTIONS as { charts: Chart[] }[]).flatMap((question) => question.charts);

// website.test.ts checks that TYPE_TO_EXAMPLE has every chart type.
it('the guide to choosing a chart has every chart type, once', () => {
  expect(charts.flatMap((chart) => chart.types).sort()).toEqual(Object.keys(TYPE_TO_EXAMPLE).sort());
});

it('says for each chart when to use it and when not to', () => {
  for (const { name, use, avoid } of charts) {
    expect(use, name).toMatch(/^[A-Z].+\.$/);
    expect(avoid, name).toMatch(/^[A-Z].+\.$/);
  }
});
