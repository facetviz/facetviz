import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ page }) => page.route('**/docs/lib/facetviz.js', (route) =>
  route.fulfill({ contentType: 'text/javascript', body: "export * from '/src/index.ts';" })));

const status = (page: Page) => page.locator('#status');
const write = async (page: Page, config: object) => {
  await page.locator('#editor').fill(JSON.stringify(config));
  await expect(status(page)).toHaveText(/rendered ✓$/);
};
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const column = { chart: { type: 'column' }, title: { text: 'Shared sales' }, series: [{ name: 'A', data: [3, 6, 4] }] };

test('playground: a link opens the same chart for someone else', async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/docs/playground.html?preset=Pie');
  await write(page, column);
  await page.getByRole('button', { name: 'Share link' }).click();
  await expect(status(page)).toHaveText('link copied ✓');
  const link = await clipboard(page);
  expect(link).toBe(page.url());

  const other = await (await browser.newContext()).newPage();
  await other.route('**/docs/lib/facetviz.js', (route) => route.fulfill({ contentType: 'text/javascript', body: "export * from '/src/index.ts';" }));
  await other.goto(link);
  await expect(other.locator('#preview svg')).toContainText('Shared sales');
  expect(JSON.parse(await other.locator('#editor').inputValue())).toEqual(column);
  await other.context().close();

  // The address no longer fits a config that was changed.
  await write(page, { ...column, title: { text: 'Changed' } });
  expect(page.url()).not.toContain('#');
});

test('playground: the code is copied, and what cannot be shared says so', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/docs/playground.html');
  await write(page, column);
  await page.getByRole('button', { name: 'Copy code' }).click();
  await expect(status(page)).toHaveText('code copied ✓');
  const code = await clipboard(page);
  expect(code).toContain("import { FacetViz } from 'facetviz';");
  expect(code).toContain('text: "Shared sales"');

  await write(page, { series: [{ type: 'line', data: Array.from({ length: 6000 }, (_, i) => Math.sin(i * i) * 1000) }] });
  await page.getByRole('button', { name: 'Share link' }).click();
  await expect(status(page)).toHaveText('too long for a link: copy the code instead');
  expect(await clipboard(page)).toBe(code);

  await page.locator('#editor').fill('{ not json');
  await page.getByRole('button', { name: 'Share link' }).click();
  await expect(status(page)).toHaveText('fix the JSON first');

  await page.goto('/docs/playground.html#config=damaged');
  await expect(status(page)).toHaveText('the link is damaged: this is an example');
  await expect(page.locator('#preview svg')).toBeVisible();
});

test('playground: a config in a link cannot run a script', async ({ page }) => {
  await page.goto('/docs/playground.html');
  const packed = await page.evaluate(async () => {
    const { packConfig } = await import(/* @vite-ignore */ '/docs/playground-share.js' as string);
    return packConfig({
      chart: { type: 'column' },
      tooltip: { format: 'Hovered <img src="x" onerror="window.ran = true"><iframe srcdoc="<script>parent.ran = true</script>"></iframe>' },
      series: [{ data: [3, 6, 4] }],
    });
  });
  const blocked: string[] = [];
  page.on('console', (message) => { if (/Content Security Policy/.test(message.text())) blocked.push(message.text()); });
  await page.goto('about:blank');
  await page.goto(`/docs/playground.html#config=${packed}`);
  await page.locator('.facet-point').first().hover();
  await expect(page.getByText('Hovered').first()).toBeVisible();
  await expect.poll(() => blocked.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => 'ran' in window)).toBe(false);
});
