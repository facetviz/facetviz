import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

let el: HTMLElement;
beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
});
const draw = (options: ChartOptions) => new FacetViz(el, { ...options, chart: { width: 600, height: 400, animation: false, ...options.chart } });
const shape = () => el.querySelector('.facet-series path')!;
const xs = (d: string) => [...d.matchAll(/[ML]\s*(-?[\d.]+)/g)].map((m) => Number(m[1]));

describe('path', () => {
  it('joins points in the order given, even back along x', () => {
    draw({ chart: { type: 'path' }, series: [{ data: [{ x: 1, y: 1 }, { x: 5, y: 2 }, { x: 3, y: 3 }] }] });
    const [a, b, c] = xs(shape().getAttribute('d')!);
    expect(a).toBeLessThan(c);
    expect(c).toBeLessThan(b);
    expect(shape().getAttribute('fill')).toBe('none');
    expect(el.querySelectorAll('.facet-a11y-point').length).toBe(3);
  });

  it('starts another piece at a null, which takes no room on the axis', () => {
    draw({ chart: { type: 'path' }, series: [{ data: [[2000, 1], [2010, 2], null, [2020, 3], [2030, 1]] }] });
    const pieces = [...el.querySelectorAll('.facet-series path[fill="none"]')];
    expect(pieces.length).toBe(2);
    const all = pieces.flatMap((p) => xs(p.getAttribute('d')!));
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(400);
  });
});

describe('polygon', () => {
  it('is closed and filled, with a hole where a piece lies inside another', () => {
    draw({ chart: { type: 'polygon' }, series: [{ color: '#ff0000', data: [[0, 0], [9, 0], [9, 9], [0, 9], null, [3, 3], [6, 3], [6, 6], [3, 6]] }] });
    expect(shape().getAttribute('d')!.match(/Z/g)).toHaveLength(2);
    expect(shape().getAttribute('fill')).toBe('#ff0000');
    expect(shape().getAttribute('fill-rule')).toBe('evenodd');
    // Its corners answer to the pointer without being drawn.
    expect(el.querySelectorAll('.facet-point-hit').length).toBe(8);
  });

  it('goes over a scatter chart', () => {
    draw({ chart: { type: 'scatter' }, xAxis: { type: 'linear' }, series: [{ data: [[1, 1], [2, 2]] }, { type: 'polygon', data: [[1, 1], [3, 1], [2, 3]] }] });
    expect(el.querySelectorAll('.facet-polygon').length).toBe(1);
  });
});
