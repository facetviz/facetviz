import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const SITE = 'https://facetviz.github.io/facetviz/';
const pages = readdirSync('docs').filter((file) => file.endsWith('.html'));
const read = (file: string) => readFileSync(`docs/${file}`, 'utf8');

it('every page of the website has the icon', () => {
  expect(pages).toContain('404.html');
  for (const page of pages) {
    const icons = [...read(page).matchAll(/<link rel="icon" href="\.\/([^"]+)"/g)].map(([, file]) => file);
    expect(icons, page).toEqual(['assets/icon.png', 'assets/icon.svg']);
  }
  for (const file of ['icon.png', 'icon.svg']) expect(existsSync(`docs/assets/${file}`)).toBe(true);
});

it('every page of the website has the footer', () => {
  for (const page of pages) expect(read(page), page).toContain('<script src="./footer.js" defer></script>');
});

it('the sitemap lists every page that search engines may show', () => {
  const listed = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  const open = pages.filter((page) => !/<meta name="robots" content="noindex"/.test(read(page)));
  expect(listed.sort()).toEqual(open.map((page) => SITE + (page === 'index.html' ? '' : page)).sort());
  expect(open).not.toContain('screen-reader.html');
  expect(open).not.toContain('404.html');
});
