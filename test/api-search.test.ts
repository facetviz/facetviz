import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { marked } from '../docs/lib/marked.esm.js';
import { buildIndex, search } from '../docs/api-search.js';

type Entry = { kind: string; name: string; section: string; el: HTMLElement };
let entries: Entry[];
beforeAll(() => {
  const root = document.createElement('div');
  root.innerHTML = marked.parse(readFileSync('docs/API.md', 'utf8')) as string;
  entries = buildIndex(root);
});
const find = (query: string): string[] => search(entries, query)
  .map((e: Entry) => `${e.kind === 'text' ? '~' : ''}${e.section ? `${e.section} > ` : ''}${e.kind === 'text' ? '' : e.name}`);

describe('the search of the API reference', () => {
  it('finds every option of its tables by name', () => {
    const options = entries.filter((e) => e.kind === 'option');
    expect(options.length).toBeGreaterThan(400);
    const missed = [...new Set(options.map((e) => e.name))].filter((name) => search(entries, name)[0]?.name !== name);
    expect(missed).toEqual([]);
  });

  it('gives each section and option its own id', () => {
    const ids = entries.filter((e) => e.kind !== 'text').map((e) => e.el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('axisoptions.min');
  });

  it('puts the option of the place that is named first', () => {
    expect(find('yAxis.min')[0]).toBe('AxisOptions > min');
    expect(find('legend align')[0]).toBe('LegendOptions > align');
    expect(find('update')[0]).toBe('Instance methods > chart.update(options)');
  });

  it('finds sections, in any case, and what is only mentioned', () => {
    expect(find('TOOLTIPOPTIONS')[0]).toBe('TooltipOptions');
    expect(find('screen reader').length).toBeGreaterThan(0);
    expect(find('  ')).toEqual([]);
    expect(find('no such thing')).toEqual([]);
  });
});
