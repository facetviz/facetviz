import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { headingId } from '../docs/site.js';
import { EXAMPLES, slug, TYPE_CATEGORIES, TYPE_TO_EXAMPLE } from '../docs/examples-data.js';

const read = (file: string) => readFileSync(file, 'utf8');
const source = read('src/core/options.ts');
const union = source.slice(source.indexOf('export type BuiltInChartType'), source.indexOf('export interface CustomChartTypes'));
const types = [...union.matchAll(/^\s*\| "(\w+)"/gm)].map(([, name]) => name).sort();

describe('the website', () => {
  it('has an example of every chart type', () => {
    expect(types).toContain('sparkline');
    expect(Object.keys(TYPE_TO_EXAMPLE).sort()).toEqual(types);
  });

  it('lists every chart type in the guide, once', () => {
    expect(Object.values(TYPE_CATEGORIES).flat().sort()).toEqual(types);
  });

  it('has no link to a section or an example that is not there', () => {
    const markdown = read('docs/API.md').replace(/^```[^]*?^```/gm, '');
    const headings = [...markdown.matchAll(/^#{2,4} (.+)$/gm)].map(([, text]) => headingId(text.replace(/`/g, '')));
    const ids = (page: string) => [...read(`docs/${page}.html`).matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
    const places: Record<string, string[]> = {
      api: headings,
      examples: EXAMPLES.map((example: { title: string }) => slug(example.title)),
      index: ids('index'),
      features: ids('features'),
      choose: ids('choose'),
    };
    const broken: string[] = [];
    const check = (from: string, page: string, id: string) => {
      if (!places[page].includes(id)) broken.push(`${from} → ${page}#${id}`);
    };
    for (const [, id] of markdown.matchAll(/\]\(#([^)]+)\)/g)) check('API.md', 'api', id);
    for (const from of ['index', 'features', 'examples', 'api', 'choose']) {
      for (const [, page, id] of read(`docs/${from}.html`).matchAll(/href="(?:\.\/(?:(\w+)\.html)?)?#([\w-]+)"/g)) check(from, page ?? from, id);
    }
    // The home page and the guide to choosing a chart make their links from this list.
    for (const [type, id] of Object.entries(TYPE_TO_EXAMPLE)) check(type, 'examples', id as string);
    expect(broken).toEqual([]);
  });
});
