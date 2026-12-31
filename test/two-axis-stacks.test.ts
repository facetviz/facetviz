import { afterEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

afterEach(() => { document.body.innerHTML = ''; });

const spans = (options: ChartOptions, side: 'x' | 'y', size: 'width' | 'height') => {
  const el = document.body.appendChild(document.createElement('div'));
  new FacetViz(el, { ...options, chart: { width: 600, height: 400, animation: false, ...options.chart } });
  return [...el.querySelectorAll('.facet-series')].map((g) => {
    const r = g.querySelector('.facet-point')!;
    return [Number(r.getAttribute(side)), Number(r.getAttribute(side)) + Number(r.getAttribute(size))];
  });
};
const stacked = (type: 'column' | 'bar', axes: number[]): ChartOptions => ({
  chart: { type }, xAxis: { categories: ['A', 'B'] }, yAxis: [{}, { opposite: true }],
  series: axes.map((yAxis, i) => ({ name: `S${i}`, stacking: 'normal', yAxis, data: [i + 1, 2] })),
} as ChartOptions);

describe('stacks on two y axes', () => {
  it.each([['column', 'x', 'width'], ['bar', 'y', 'height']] as const)('stand side by side (%s)', (type, side, size) => {
    const [a, b, c, d] = spans(stacked(type, [0, 0, 1, 1]), side, size);
    expect(a).toEqual(b);
    expect(c).toEqual(d);
    expect(c[0]).toBeGreaterThanOrEqual(a[1]);
  });

  it('keep the full width on one axis', () => {
    const [a] = spans(stacked('column', [0, 0]), 'x', 'width');
    const [b] = spans(stacked('column', [0, 0, 1]), 'x', 'width');
    expect(a[1] - a[0]).toBeGreaterThan((b[1] - b[0]) * 1.8);
  });
});
