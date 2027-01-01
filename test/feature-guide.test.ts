import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const page = readFileSync('docs/features.html', 'utf8');
const exported = JSON.parse(readFileSync('package.json', 'utf8')).exports as Record<string, unknown>;

describe('docs/features.html', () => {
  const modular = page.slice(page.indexOf('id="modular-builds"'));
  const imports = [...modular.slice(0, modular.indexOf('</article>')).matchAll(/'facetviz\/([\w/-]+)'/g)].map((m) => `./${m[1]}`);

  it('names only imports that the package has', () => {
    const patterns = Object.keys(exported).map((key) => new RegExp(`^${key.replace(/\./g, '\\.').replace('*', '[\\w-]+')}$`));
    expect(imports.length).toBeGreaterThan(3);
    for (const path of imports) expect(patterns.some((pattern) => pattern.test(path)), path).toBe(true);
  });

  it('names every part that facetviz/core leaves out', () => {
    const layouts = readdirSync('src/entries/layouts').filter((file) => file !== 'all.ts').map((file) => `./layouts/${file.replace('.ts', '')}`);
    const parts = [...layouts, './validation', './data-table'];
    expect(layouts.length).toBeGreaterThan(2);
    for (const part of parts) expect(imports).toContain(part);
  });
});
