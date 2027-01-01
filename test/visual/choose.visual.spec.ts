import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'dark' });
// With the library as it is now: the copy in docs/lib is from an older build.
test.beforeEach(({ page }) => page.route('**/docs/lib/facetviz.js', (route) =>
  route.fulfill({ contentType: 'text/javascript', body: "export * from '/src/index.ts';" })));

test('website: the guide to choosing a chart draws one for each question, and fits a phone', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/docs/choose.html');
  const questions = await page.locator('.question').count();
  expect(questions).toBeGreaterThan(5);
  await expect(page.locator('.question-chart svg.facet-root')).toHaveCount(questions);

  await page.addStyleTag({ content: 'body, button, a, code { font-family: Verdana, sans-serif !important; letter-spacing: 1px !important; }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  expect(errors).toEqual([]);
});

test('website: a link to one question opens there, and its example is one click away', async ({ page }) => {
  await page.goto('/docs/choose.html#flow');
  await expect(page.getByRole('heading', { name: 'How does it flow or connect?' })).toBeInViewport();
  await page.getByRole('link', { name: 'Example of sankey' }).click();
  await expect(page).toHaveURL(/examples\.html#ex-/);
  await expect(page.locator('.example.target svg.facet-root')).toBeInViewport();
});
