import { expect, test } from '@playwright/test';

for (const [name, viewport] of [['a desktop', { width: 1100, height: 700 }], ['a phone', { width: 375, height: 740 }]] as const) {
  test(`API search: the keyboard goes to an option, on ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/docs/api.html');
    await expect(page.locator('#api-content h2').first()).toBeVisible();
    const field = page.getByRole('combobox', { name: 'Search the API reference' });
    const results = page.getByRole('listbox', { name: 'Results' });

    await expect(page.locator('#api-nav a')).toHaveCount(await page.locator('#api-content h2').count());
    await expect(page.locator('#api-status')).toBeHidden();

    await page.keyboard.press('/');
    await expect(field).toBeFocused();
    await page.keyboard.type('startOnZero');
    await expect(results.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await expect(results).toBeHidden();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    const option = page.locator('[id="axisoptions.startOnZero"]');
    await expect(page).toHaveURL(/#axisoptions\.startOnZero$/);
    await expect(results).toBeHidden();
    await expect(option).toBeFocused();
    await expect(option).toBeInViewport();
    // Not behind the search field, which stays in view.
    const [row, box] = [await option.boundingBox(), await field.boundingBox()];
    expect(row!.y).toBeGreaterThan(box!.y + box!.height);

    // The link works on its own, and the page is no wider for the list.
    await page.reload();
    await expect(option).toBeInViewport();
    await field.fill('color');
    await expect(results).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await results.getByRole('option', { name: /LegendOptions|DataLabelOptions/ }).first().click();
    await expect(results).toBeHidden();
    await expect(page.locator('.api-found')).toBeInViewport();

    await field.fill('no such option');
    await expect(page.getByRole('status')).toHaveText('Nothing found');
  });
}
