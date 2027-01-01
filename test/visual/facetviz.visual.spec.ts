import { expect, test } from '@playwright/test';
import type { ChartType } from '../../src/index.js';

const chartTypes: ChartType[] = [
  'bar', 'column', 'arearange', 'areasplinerange', 'line', 'spline', 'step',
  'area', 'areaspline', 'pie', 'donut', 'scatter', 'jitter', 'boxplot',
  'dumbbell', 'lollipop', 'slope', 'butterfly', 'columnrange', 'tick', 'radialbar',
  'heatmap', 'bullet', 'candlestick', 'gauge', 'waterfall', 'histogram',
  'timeline', 'funnel', 'treegraph', 'bubble', 'radar', 'sunburst', 'treemap', 'map', 'decomp', 'sankey',
  'calendar', 'gantt', 'marimekko', 'errorbar', 'sparkline', 'path', 'polygon', 'bump', 'waffle',
];

async function waitForFixture(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForSelector('body[data-ready="true"]');
  await expect(page.locator('.fixture-card')).toBeVisible();
}

test.describe('all registered chart types', () => {
  for (const type of chartTypes) {
    test(type, async ({ page }) => {
      await page.goto(`/test/visual/fixtures.html?type=${type}`);
      await waitForFixture(page);
      await expect(page.locator(`[data-fixture="${type}"]`)).toHaveScreenshot(`${type}.png`);
    });
  }
});

test.describe('themes', () => {
  for (const theme of ['light', 'dark', 'high-contrast', 'pastel']) {
    test(theme, async ({ page }) => {
      await page.goto(`/test/visual/fixtures.html?theme=${theme}`);
      await waitForFixture(page);
      await expect(page.locator(`[data-fixture="theme-${theme}"]`)).toHaveScreenshot(`theme-${theme}.png`);
    });
  }
});

test('responsive compact layout', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?mode=responsive');
  await waitForFixture(page);
  await expect(page.locator('[data-fixture="responsive"]')).toHaveScreenshot('responsive-compact.png');
});

test('polar layout, titles, and annotation', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?mode=layout-features');
  await waitForFixture(page);
  await expect(page.locator('[data-fixture="layout-features"]')).toHaveScreenshot(
    'layout-features.png',
  );
});

test('polar dumbbell connects radial low/high endpoints', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?mode=polar-dumbbell');
  await waitForFixture(page);
  await expect(page.locator('[data-fixture="polar-dumbbell"]')).toHaveScreenshot(
    'polar-dumbbell.png',
  );
});

test('inverted polar uses a radial x-axis and circular y-axis', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?mode=inverted-polar');
  await waitForFixture(page);
  await expect(page.locator('[data-fixture="inverted-polar"]')).toHaveScreenshot(
    'inverted-polar.png',
  );
});

test('data update before and after', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?mode=update');
  await waitForFixture(page);
  const fixture = page.locator('[data-fixture="update"]');
  await expect(fixture).toHaveScreenshot('update-before.png');
  await page.locator('#apply-update').click({ force: true });
  await expect(page.locator('body')).toHaveAttribute('data-updated', 'true');
  await expect(fixture).toHaveScreenshot('update-after.png');
});

test('keyboard point navigation exposes focus and tooltip state', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?type=column');
  await waitForFixture(page);
  await expect(page.locator('svg.facet-root')).toHaveAttribute('role', 'figure');
  const first = page.getByRole('img', { name: 'North, Jan: 5' });
  const second = page.getByRole('img', { name: 'North, Feb: 3' });
  await first.focus();
  await first.press('ArrowRight');
  await expect(second).toBeFocused();
  await expect(page.locator('.facet-tooltip')).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-fixture="column"]')).toHaveScreenshot('keyboard-point-focus.png');
});

for (const mode of ['horizontal-waterfall', 'horizontal-range']) {
  test(mode, async ({ page }) => {
    await page.goto(`/test/visual/fixtures.html?mode=${mode}`);
    await waitForFixture(page);
    await expect(page.locator(`[data-fixture="${mode}"]`)).toHaveScreenshot(`${mode}.png`);
  });
}

test('Tab goes from before a chart to its first point, to its legend, and on', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?type=column');
  const chart = page.locator('[data-fixture="column"]');
  await expect(chart.locator('svg.facet-root')).toBeVisible();
  await chart.evaluate((el) => {
    el.insertAdjacentHTML('beforebegin', '<button id="before">Before</button>');
    el.insertAdjacentHTML('afterend', '<button id="after">After</button>');
  });
  await page.locator('#before').focus();
  const stops: string[] = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    stops.push(await page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!));
  }
  expect(stops).toEqual(['North, Jan: 5', 'North', 'South', 'After']);
});

test('the data of a canvas chart opens as a table from the keyboard', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html?mode=canvas-data');
  await waitForFixture(page);
  const open = page.getByRole('button', { name: 'Show data as a table' });
  await open.focus();
  await expect(page.locator('[data-fixture="canvas-data"]')).toHaveScreenshot('data-table-button.png');
  await page.keyboard.press('Enter');
  const next = page.getByRole('button', { name: 'Next' });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(next).toBeFocused();
  await expect(page.locator('.facet-data-table').getByRole('status')).toHaveText('Page 2 of 20');
  await expect(page.locator('[data-fixture="canvas-data"]')).toHaveScreenshot('data-table.png');
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
});

test('a table keeps the keyboard focus when it is sorted and its page turned', async ({ page }) => {
  await page.goto('/test/visual/fixtures.html');
  await page.evaluate(async () => {
    const { FacetTable } = await import(/* @vite-ignore */ '/src/index.ts' as string);
    document.body.innerHTML = '<div id="table"></div>';
    new FacetTable('#table', {
      columns: [{ key: 'n', header: 'Number', sortable: true }],
      rows: Array.from({ length: 6 }, (_, n) => ({ n })),
      pagination: { pageSize: 2 },
    });
  });
  const sort = page.getByRole('button', { name: 'Number' });
  await sort.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(sort).toBeFocused();
  await expect(page.getByRole('columnheader')).toHaveAttribute('aria-sort', 'descending');

  const next = page.getByRole('button', { name: 'Next' });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(next).toBeFocused();
  await page.keyboard.press('Enter');
  // The last page: Next can't be used any more.
  await expect(page.getByRole('button', { name: '3', exact: true })).toBeFocused();
});
