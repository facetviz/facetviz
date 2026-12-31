import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

// Bugs found by reviewing the visual screenshots.

let el: HTMLElement;
beforeEach(() => {
  el = document.createElement('div');
  document.body.appendChild(el);
});
afterEach(() => el.remove());

const draw = (options: ChartOptions, width = 418, height = 278) => {
  el.innerHTML = '';
  new FacetViz(el, { ...options, chart: { width, height, animation: false, reflow: false, ...options.chart } });
  return el;
};
const lines = (root: Element, axis: string) =>
  root.querySelectorAll(`[data-fv-id="${axis}"] line:not(.facet-gridline):not(.facet-minor-gridline)`).length;
const num = (e: Element, name: string) => Number(e.getAttribute(name));
const texts = (root: Element, text: string) => [...root.querySelectorAll('.facet-axes text')].filter((t) => t.textContent === text);

describe('visual review', () => {
  const xAxis = { categories: ['A', 'B', 'C'] };

  it('draws no y axis line or tick marks when the chart has no yAxis option', () => {
    const series = [{ type: 'column' as const, name: 'S', data: [1, 2, 3] }];
    expect(lines(draw({ xAxis, series }), 'yAxis[0]')).toBe(0);
    expect(lines(draw({ xAxis, series }), 'xAxis[0]')).toBeGreaterThan(0);
    // A polar chart's radial axis keeps them, as with a yAxis option.
    const polar = (o: Partial<ChartOptions>) => draw({ chart: { polar: true }, xAxis, series, ...o }).querySelectorAll('.facet-axes line').length;
    expect(polar({})).toBe(polar({ yAxis: {} }));
  });

  it('keeps a butterfly chart\'s side names below its tick labels', () => {
    for (const [w, h] of [[418, 278], [640, 400], [900, 600]]) {
      const root = draw({
        chart: { type: 'butterfly' },
        xAxis,
        series: [{ name: 'Left', data: [30, 42, 38] }, { name: 'Right', data: [28, 40, 39] }],
      }, w, h);
      const tick = texts(root, '0')[0];
      const name = texts(root, 'Left')[0];
      const size = parseFloat(name.getAttribute('font-size') ?? '12');
      expect(num(name, 'y') - num(tick, 'y')).toBeGreaterThanOrEqual(size + 2);
      expect(num(name, 'y')).toBeLessThan(h);
    }
  });

  it('keeps a y axis title clear of its labels on a small chart', () => {
    const titleX = (margin?: number) =>
      num(texts(draw({ xAxis, yAxis: { title: { text: 'Life', margin } }, series: [{ type: 'line', name: 'S', data: [50, 60, 90] }] }), 'Life')[0], 'x');
    const labelX = () => num([...el.querySelectorAll('[data-fv-id="yAxis[0]"] text')].filter((t) => /^\d+$/.test(t.textContent ?? ''))[0], 'x');
    const gap = (margin?: number) => { const x = titleX(margin); return labelX() - x; };
    // The default gap shrinks with the chart, but not until they touch.
    expect(gap()).toBeGreaterThanOrEqual(gap(6));
    expect(gap(2)).toBeLessThan(gap(6));
  });

  it('scales a radar chart to its series', () => {
    const root = draw({
      chart: { type: 'radar' },
      xAxis: { categories: ['Speed', 'Power', 'Range', 'Control'] },
      series: [{ name: 'Alpha', data: [8, 6, 7, 4] }, { name: 'Bravo', data: [6, 8, 5, 3] }],
    });
    const points = (selector: string) => [...root.querySelectorAll(selector)].map((p) =>
      (p.getAttribute('points') ?? '').split(' ').map((xy) => xy.split(',').map(Number)));
    const frame = points('.facet-axes polygon').at(-1)!;
    const [alpha] = points('.facet-radar polygon');
    // The largest value reaches the outer ring, and none goes past it.
    expect(alpha[0][1]).toBeCloseTo(frame[0][1], 5);
    const width = (ps: number[][]) => Math.max(...ps.map((p) => p[0])) - Math.min(...ps.map((p) => p[0]));
    expect(width(alpha)).toBeLessThan(width(frame));
  });
});
