import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type CDPSession } from '@playwright/test';
import type { StepResult } from './steps.js';

// What happens to a chart that is already drawn: 4 series of 300 points, each
// an SVG element. Times are the browser's own main-thread time per step, with
// style, layout and paint; counts are the same on every machine.
//
// To compare with the baseline: npm run performance:record, then
// git diff test/performance/baseline.json. Times depend on the machine, so
// record the old and the new code on the same one.

interface Result extends StepResult {
  /** Style and layout. */
  layoutMs: number;
  /** Everything else, mostly paint. A little low: layout forced by the script counts in both. */
  paintMs: number;
  totalMs: number;
}

const TYPES = ['column', 'line', 'scatter'];
const TIMES = 12;

/** Most work a step may do. Times are several times what they take on a
 * laptop: counts are what catches a small regression. */
const LIMITS: Record<string, Partial<Result>> = {
  render: { totalMs: 400, elements: 1_500, listeners: 20_000, measured: 10 },
  resize: { totalMs: 400, elements: 1_500, listeners: 20_000, measured: 10 },
  title: { totalMs: 400, elements: 1_500, listeners: 20_000, measured: 10 },
  'add-point': { totalMs: 400, elements: 1_500, listeners: 20_000, measured: 10 },
  'toggle-legend': { totalMs: 400, elements: 1_500, listeners: 20_000, measured: 10 },
  hover: { totalMs: 100, elements: 0, listeners: 0, measured: 0 },
};

async function metrics(client: CDPSession): Promise<Record<string, number>> {
  const { metrics: list } = await client.send('Performance.getMetrics');
  return Object.fromEntries(list.map((m) => [m.name, m.value]));
}

const record = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.FACETVIZ_RECORD;
const file = 'test/performance/baseline.json';

// With the entry animation, as most readers see it.
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

for (const type of TYPES) {
  test(`steps on a ${type} chart stay within their limits`, async ({ page }, testInfo) => {
    await page.goto(`/test/performance/steps.html?type=${type}`);
    await page.waitForSelector('body[data-ready="true"]');
    const client = await page.context().newCDPSession(page);
    await client.send('Performance.enable');
    const results: Record<string, Result> = {};
    for (const step of Object.keys(LIMITS)) {
      await page.evaluate((name) => window.runStep(name, 4), step); // warm up
      const before = await metrics(client);
      const { scriptMs, ...counts } = await page.evaluate(([name, times]) => window.runStep(name, times), [step, TIMES] as const);
      const after = await metrics(client);
      const per = (...names: string[]) => names.reduce((sum, name) => sum + after[name] - before[name], 0) * 1_000 / TIMES;
      const round = (v: number) => Math.round(Math.max(0, v) * 10) / 10;
      const layout = per('LayoutDuration', 'RecalcStyleDuration');
      const total = per('TaskDuration');
      results[step] = { totalMs: round(total), scriptMs: round(scriptMs), layoutMs: round(layout), paintMs: round(total - scriptMs - layout), ...counts };
    }
    console.log(`[performance] ${type}: ${JSON.stringify(results)}`);
    await testInfo.attach(`${type}-steps`, { body: JSON.stringify(results, null, 2), contentType: 'application/json' });
    if (record) {
      mkdirSync('test/performance', { recursive: true });
      let all: Record<string, unknown> = {};
      try { all = JSON.parse(readFileSync(file, 'utf8')); } catch { /* the first one */ }
      writeFileSync(file, `${JSON.stringify({ ...all, [type]: results }, null, 2)}\n`);
    }
    for (const [step, limits] of Object.entries(LIMITS))
      for (const [name, most] of Object.entries(limits))
        expect.soft(results[step][name as keyof Result], `${step}: ${name}`).toBeLessThanOrEqual(most);
  });
}
