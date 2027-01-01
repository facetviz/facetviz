import { expect, test } from '@playwright/test';

// The website, on a phone in dark mode.
test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'dark' });

for (const name of ['index', 'features', 'examples', 'api', 'theme', 'canvas', 'playground']) {
  test(`website: ${name} fits a phone and follows dark mode`, async ({ page }) => {
    await page.goto(`/docs/${name}.html`);
    if (name === 'api') await expect(page.locator('#api-content h2').first()).toBeVisible();
    else await expect(page.locator('svg.facet-root').first()).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    // Nor with a wider font, as systems differ.
    await page.addStyleTag({ content: 'body, button, select, input, a, label, code { font-family: Verdana, sans-serif !important; letter-spacing: 1px !important; }' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    // Only the examples of a light theme stay light.
    const light = await page.locator('svg.facet-root').evaluateAll((charts) => charts
      .filter((chart) => chart.querySelector(':scope > rect')?.getAttribute('fill') === '#ffffff')
      .map((chart) => chart.closest('.example')?.id ?? chart.getAttribute('aria-label')));
    expect(light).toEqual(name === 'examples' ? ['ex-light-theme'] : []);

    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/assets\/preview\.png$/);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
  });
}

test('website: the page links are in the menu, and charts follow the theme button', async ({ page }) => {
  await page.goto('/docs/index.html');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#side').getByRole('link', { name: 'Theme', exact: true })).toBeVisible();
  const background = page.locator('#hero-chart svg > rect').first();
  await expect(background).toHaveAttribute('fill', '#141926');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(background).toHaveAttribute('fill', '#ffffff');
});
