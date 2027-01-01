import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'dark' });

// As GitHub Pages serves it: at the address that is missing, below /facetviz/.
test('website: the page for a missing address leads back, also from a subfolder', async ({ page, baseURL }) => {
  const site = 'https://facetviz.github.io/facetviz/';
  await page.route('https://facetviz.github.io/**', async (route) => {
    const url = route.request().url();
    const path = url.startsWith(site) ? url.slice(site.length) || 'index.html' : undefined;
    // The dev server sends a stylesheet as such only to who asks for one.
    const get = (file: string) => page.request.get(`${baseURL}/docs/${file}`, { headers: { accept: route.request().headers().accept ?? '*/*' } });
    if (path && !path.startsWith('guide/')) return route.fulfill({ response: await get(path) });
    await route.fulfill({ status: 404, contentType: 'text/html', body: await (await get('404.html')).text() });
  });
  const failed: string[] = [];
  // Only the site's own files: the dev server adds a script to the page.
  page.on('response', (response) => {
    if (!response.ok() && response.url().startsWith(site) && !response.url().includes('/guide/')) failed.push(response.url());
  });

  await page.goto(`${site}guide/old/page.html`);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  // Its styles came along: the page is dark, and fits.
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 14, 22)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  const links = await page.getByRole('main').getByRole('link').evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
  expect(links.slice(0, 3)).toEqual([site, `${site}examples.html`, `${site}api.html`]);
  const canvas = page.getByRole('navigation', { name: 'More pages' }).getByRole('link', { name: 'Canvas parts' });
  expect(await canvas.evaluate((a) => (a as HTMLAnchorElement).href)).toBe(`${site}canvas.html`);
  expect(failed).toEqual([]);
});
