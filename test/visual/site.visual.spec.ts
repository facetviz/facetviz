import { expect, test } from '@playwright/test';

// The website, on a phone in dark mode.
test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'dark' });
// With the library as it is now: the copy in docs/lib is from an older build.
test.beforeEach(({ page }) => page.route('**/docs/lib/facetviz.js', (route) =>
  route.fulfill({ contentType: 'text/javascript', body: "export * from '/src/index.ts';" })));

for (const name of ['index', 'features', 'examples', 'api', 'theme', 'canvas', 'playground', 'screen-reader']) {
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

    const more = page.getByRole('navigation', { name: 'More pages' });
    await more.scrollIntoViewIfNeeded();
    for (const link of ['Changelog', 'Migration guide', 'Canvas parts', 'Guide for coding agents (llms.txt)'])
      await expect(more.getByRole('link', { name: link })).toBeInViewport();
    // A browser shows Markdown as it is written.
    await expect(page.locator('a[href$=".md"]:not([href^="https://github.com/"])')).toHaveCount(0);
  });
}

test('website: the page without a build step draws when copied', async ({ page, baseURL }) => {
  await page.goto('/docs/index.html');
  const copied = await page.locator('#no-build ~ pre code').first().innerText();
  // The library as it is now, in place of the CDN's.
  await page.route('https://cdn.jsdelivr.net/npm/facetviz@*/+esm', (route) => route.fulfill({
    contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: `export * from '${baseURL}/src/index.ts';`,
  }));
  await page.route('**/copied.html', (route) => route.fulfill({ contentType: 'text/html', body: copied }));
  await page.goto('/copied.html');
  await expect(page.locator('#chart svg.facet-root')).toContainText('Hello FacetViz');
});

test('website: the page links are in the menu, and charts follow the theme button', async ({ page }) => {
  await page.goto('/docs/index.html');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#side').getByRole('link', { name: 'Theme', exact: true })).toBeVisible();
  const background = page.locator('#hero-chart svg > rect').first();
  await expect(background).toHaveAttribute('fill', '#141926');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(background).toHaveAttribute('fill', '#ffffff');
});

test('website: a link to a section of the API reference goes to it', async ({ page }) => {
  await page.goto('/docs/api.html#text--label-formatting');
  await expect(page.getByRole('heading', { name: 'Text & label formatting' })).toBeInViewport();
});

test('website: "Edit this chart" opens that chart in the playground', async ({ page }) => {
  await page.goto('/docs/index.html');
  await page.getByRole('link', { name: 'Edit this chart' }).click();
  await expect(page.locator('svg.facet-root').first()).toContainText('Quarterly revenue');
});

test('website: every example draws', async ({ page }) => {
  await page.goto('/docs/examples.html');
  await expect(page.locator('.example').last().locator('.chart > *').first()).toBeVisible();
  expect(await page.locator('.example .chart > p').allInnerTexts()).toEqual([]);
});

test('website: the screen reader test asks for what the charts really say', async ({ page }) => {
  await page.goto('/docs/screen-reader.html');
  await expect(page.locator('#card .facet-card')).toBeVisible();
  const part = (id: string) => page.locator(`#${id} .sr-chart`);
  // All that a part says: names, descriptions and text, as steps are taken.
  const said: Record<string, string[]> = {};
  const listen = async (id: string) => {
    said[id] = (said[id] ?? []).concat(await part(id).evaluate((root) => [
      ...[...root.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label')!),
      ...[...root.querySelectorAll('[aria-roledescription]')].map((el) => el.getAttribute('aria-roledescription')!),
      ...[...root.querySelectorAll('[aria-describedby]')].map((el) => document.getElementById(el.getAttribute('aria-describedby')!)!.textContent!),
      ...[...root.querySelectorAll('button, [role=button]')].flatMap((el) => ['button', el.textContent!.trim()]),
      ...[...root.querySelectorAll('[role=region]')].map(() => 'region'),
      ...[...root.querySelectorAll('th, td, [role=status], .facet-card *')].map((el) => el.textContent!.trim()),
    ]));
  };
  for (const id of ['points', 'unit', 'shared', 'table', 'card']) {
    const first = part(id).locator('.facet-a11y-point').first();
    if (await first.count()) await first.focus();
    await listen(id);
  }
  await listen('canvas');
  await part('canvas').getByRole('button').focus();
  await page.keyboard.press('Enter');
  await listen('canvas');
  await part('canvas').getByRole('button', { name: 'Next' }).focus();
  await page.keyboard.press('Enter');
  await listen('canvas');

  const parts = await page.evaluate(() => (window as unknown as { PARTS: { id: string; steps: { hear: string[] }[] }[] }).PARTS);
  for (const { id, steps } of parts) for (const { hear } of steps) for (const words of hear) expect(said[id], `${id}: ${words}`).toContain(words);

  await page.locator('#setup').fill('A reader');
  await page.locator('#points').getByLabel('As it should').first().check();
  await expect(page.locator('#result')).toHaveValue(/\*\* A reader[^]*\| 1\.1 \| works \|[^]*\| 1\.2 \| not tried \|/);
});

test('website: the complete snippets of the feature guide draw what is shown above them', async ({ page }) => {
  await page.goto('/docs/features.html');
  const ids = ['cards', 'tables', 'pivot', 'locale', 'data-table'];
  for (const id of ids) {
    const shown = page.locator(`#${id} .feature-chart`);
    await expect(shown.locator('.facet-card, .facet-table, svg.facet-root').first()).toBeVisible();
    // Run as written, in an element of its own.
    const drawn = await page.evaluate(async (source) => {
      const target = document.createElement('div');
      target.id = source.match(/new Facet\w+\('#([\w-]+)'/)![1];
      target.style.width = '480px';
      document.body.append(target);
      const names = source.match(/^import \{ (.+) \} from 'facetviz';\n/)!;
      const library = await import(/* @vite-ignore */ '/src/index.ts' as string);
      const all = names[1].split(', ');
      new Function(...all, source.slice(names[0].length))(...all.map((name) => library[name]));
      const text = target.textContent;
      target.remove();
      return text;
    }, (await page.locator(`#${id} pre code`).textContent())!);
    const words = (text: string | null) => text!.replace(/@media[^}]*\}+/g, '').replace(/\s+/g, ' ');
    expect(words(drawn), id).toBe(words(await shown.evaluate((el) => el.textContent)));
  }
  // German, and the button that opens the data.
  await expect(page.locator('#locale .feature-chart')).toContainText('März');
  await expect(page.locator('#data-table').getByRole('button', { name: 'Show data as a table' })).toBeAttached();
});

test('the keyboard focus ring shows in each chart in its own colour, and in a shadow root', async ({ page }) => {
  await page.goto('/docs/screen-reader.html');
  const rings = await page.evaluate(async () => {
    const { FacetViz } = await import(/* @vite-ignore */ '/src/index.ts' as string);
    const make = (theme: string, shadow = false) => {
      const host = document.body.appendChild(document.createElement('div'));
      const el = shadow ? host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div')) : host;
      new FacetViz(el, { chart: { type: 'column', width: 300, height: 200, animation: false }, theme, xAxis: { categories: ['a', 'b'] }, series: [{ name: 'S', data: [1, 2] }, { name: 'T', data: [2, 1] }] });
      const ring = (name: string, property: 'filter' | 'outlineStyle') => {
        const mark = el.querySelector<SVGElement>(name)!;
        mark.focus();
        return getComputedStyle(mark)[property];
      };
      return [ring('.facet-a11y-point', 'filter'), ring('.facet-legend-item', 'outlineStyle')];
    };
    return [make('light'), make('dark'), make('light', true)];
  });
  for (const [filter, outline] of rings) {
    expect(filter).toMatch(/drop-shadow\(rgb/);
    expect(outline).toBe('solid');
  }
  expect(rings[1][0]).not.toBe(rings[0][0]);
  expect(rings[2][0]).toBe(rings[0][0]);
});
