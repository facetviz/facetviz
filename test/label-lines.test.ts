import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';
import { richText } from '../src/core/rich-text.js';

function container(width: number, height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

/** Each label <text> with a line break: its lines' words and their dy. */
const lineTexts = (el: HTMLElement) =>
  [...el.querySelectorAll('text')]
    .filter((t) => [...t.children].some((c) => c.getAttribute('dy')))
    .map((t) => [...t.children].map((c) => [c.textContent, c.getAttribute('dy'), c.getAttribute('x') === t.getAttribute('x')]));

describe('a label with a line break draws as lines', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('column, bar, line, area, scatter: each line under the last, the block above the point', () => {
    for (const type of ['column', 'bar', 'line', 'area', 'scatter'] as const) {
      const el = container(600, 400);
      new FacetViz(el, {
        chart: { animation: false },
        series: [{ type, name: 'Sales', dataLabels: { enabled: true, format: '{y}\nIn Next Lines' }, data: [['A', 5]] }],
      });
      const lines = lineTexts(el);
      expect(lines.length, type).toBe(1);
      expect(lines[0].map((l) => l[0]), type).toEqual(['5', 'In Next Lines']);
      expect(lines[0][1][1], type).toBe('1.2em');
      // Each line starts at the text's x.
      expect(lines[0].every((l) => l[2]), type).toBe(true);
    }
  });

  it('a styled label keeps each run’s style on its line', () => {
    const el = container(600, 400);
    const label = richText([{ text: '5', bold: true }, { text: '\nnext', color: '#c00000' }]);
    new FacetViz(el, {
      chart: { animation: false },
      series: [{ type: 'column', name: 'Sales', dataLabels: { enabled: true, formatter: () => label }, data: [['A', 5]] }],
    });
    const t = [...el.querySelectorAll('text')].find((x) => x.textContent?.includes('next'))!;
    const rows = [...t.children];
    expect(rows.map((r) => r.textContent)).toEqual(['5', 'next']);
    expect(rows[0].querySelector('tspan')?.getAttribute('font-weight')).toBe('700');
    expect(rows[1].querySelector('tspan')?.getAttribute('fill')).toBe('#c00000');
  });

  it('above a column the lines grow up; centred they sit round the middle', () => {
    const el = container(600, 400);
    new FacetViz(el, {
      chart: { animation: false },
      series: [{ type: 'column', name: 'Sales', dataLabels: { enabled: true, format: 'a\nb\nc' }, data: [['A', 5]] }],
    });
    expect(lineTexts(el)[0][0][1]).toBe('-2.4em');
    const mid = container(600, 400);
    new FacetViz(mid, {
      chart: { animation: false },
      series: [{ type: 'column', name: 'Sales', dataLabels: { enabled: true, format: 'a\nb\nc', position: 'center' }, data: [['A', 5]] }],
    });
    expect(lineTexts(mid)[0][0][1]).toBe('-1.2em');
  });
});
