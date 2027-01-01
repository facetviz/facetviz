import { expect, test } from '@playwright/test';

// With the library as it is now: the copy in docs/lib is from an older build.
test.beforeEach(({ page }) => page.route('**/docs/lib/facetviz.js', (route) =>
  route.fulfill({ contentType: 'text/javascript', body: "export * from '/src/index.ts';" })));

test('playground: every preset draws, and together they have every chart type', async ({ page }) => {
  await page.goto('/docs/playground.html');
  await expect(page.locator('#status')).toHaveText('chart rendered ✓');
  const { failed, missing } = await page.evaluate(async () => {
    const { TYPE_TO_EXAMPLE } = await import(/* @vite-ignore */ '/docs/examples-data.js' as string);
    const select = document.querySelector<HTMLSelectElement>('#preset')!;
    const failed: string[] = [];
    const seen = new Set<string>();
    for (const { value } of [...select.options]) {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      if (!document.querySelector('#status')!.textContent!.endsWith('rendered ✓')) failed.push(value);
      // From the text, so that what JSON drops is not counted.
      const config = JSON.parse(document.querySelector<HTMLTextAreaElement>('#editor')!.value);
      if (!document.querySelector('#preview svg.facet-root, #preview .facet-table, #preview .facet-card')) failed.push(value);
      for (const type of [config.chart?.type, ...(config.series ?? []).map((s: { type?: string }) => s.type)]) seen.add(type);
    }
    return { failed, missing: Object.keys(TYPE_TO_EXAMPLE).filter((type) => !seen.has(type)) };
  });
  expect(failed).toEqual([]);
  expect(missing).toEqual([]);
});
