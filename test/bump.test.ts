import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

let el: HTMLElement;
beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
});
const draw = (options: ChartOptions) => new FacetViz(el, {
  ...options, chart: { type: 'bump', width: 600, height: 400, animation: false, ...options.chart },
});
const ranks = (chart: FacetViz) => chart.series.map((s) => s.points.map((p) => p.rank));
const labels = () => [...el.querySelectorAll('.facet-a11y-point')].map((m) => m.getAttribute('aria-label'));
const series = [{ name: 'A', data: [30, 10, 5] }, { name: 'B', data: [20, 20, null] }, { name: 'C', data: [10, 30, 5] }];

describe('bump', () => {
  it('ranks the largest value first at each x, equal ones in series order', () => {
    expect(ranks(draw({ xAxis: { categories: ['x', 'y', 'z'] }, series }))).toEqual([[1, 3, 1], [2, 2, undefined], [3, 1, 2]]);
  });

  it('ranks the smallest first when asked', () => {
    expect(ranks(draw({ plotOptions: { bump: { rankOrder: 'asc' } }, series }))).toEqual([[3, 1, 1], [2, 2, undefined], [1, 3, 2]]);
  });

  it('ranks again among the series left when one is hidden', () => {
    const chart = draw({ series });
    el.querySelectorAll('.facet-legend-item')[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ranks(chart).slice(1)).toEqual([[1, 2, undefined], [2, 1, 1]]);
  });

  it('puts the first place at the top, with a tick for every rank', () => {
    draw({ xAxis: { categories: ['x', 'y', 'z'] }, series });
    const top = (i: number) => Number(el.querySelectorAll('.facet-series')[i].querySelector('.facet-a11y-point')!.getAttribute('cy'));
    expect(top(0)).toBeLessThan(top(1));
    expect(top(1)).toBeLessThan(top(2));
    const texts = [...el.querySelectorAll('.facet-axes text')].map((t) => t.textContent);
    for (const rank of ['1', '2', '3']) expect(texts).toContain(rank);
    expect(texts).not.toContain('0');
    expect(texts).not.toContain('1.5');
  });

  it('says the value and the rank', () => {
    draw({ xAxis: { categories: ['x', 'y', 'z'] }, series });
    expect(labels()[0]).toBe('A, x: 30, Rank 1');
    el.querySelector('.facet-a11y-point')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(el.querySelector('.facet-tooltip')!.textContent).toContain('30');
    expect(el.querySelector('.facet-tooltip')!.textContent).toContain('Rank 1');
  });
});
