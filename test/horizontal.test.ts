import { afterEach, describe, expect, it, vi } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

const W = 640, H = 420;
function draw(options: ChartOptions, inverted = true): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  new FacetViz(el, { ...options, chart: { width: W, height: H, animation: false, inverted, ...options.chart }, legend: { enabled: false } });
  return el;
}
const num = (el: Element, name: string) => Number(el.getAttribute(name));
const rects = (el: Element, selector: string) => [...el.querySelectorAll(selector)].map((r) => ({
  x: num(r, 'x'), y: num(r, 'y'), width: num(r, 'width'), height: num(r, 'height'),
}));
/** Every coordinate a series draws is a number inside the chart. */
function expectInside(el: Element, selector: string): void {
  const marks = [...el.querySelectorAll(`${selector} rect, ${selector} circle, ${selector} line, ${selector} path`)];
  expect(marks.length).toBeGreaterThan(0);
  for (const m of marks) {
    const pairs = m.tagName === 'path'
      ? [...m.getAttribute('d')!.matchAll(/(-?[\d.]+|NaN)[ ,](-?[\d.]+|NaN)/g)].map((n) => [Number(n[1]), Number(n[2])])
      : m.tagName === 'line' ? [[num(m, 'x1'), num(m, 'y1')], [num(m, 'x2'), num(m, 'y2')]]
        : m.tagName === 'circle' ? [[num(m, 'cx'), num(m, 'cy')]]
          : [[num(m, 'x'), num(m, 'y')], [num(m, 'x') + num(m, 'width'), num(m, 'y') + num(m, 'height')]];
    expect(pairs.length).toBeGreaterThan(0);
    for (const [x, y] of pairs) {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(W);
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(H);
    }
  }
}

afterEach(() => { document.body.innerHTML = ''; });

describe('horizontal charts', () => {
  it('draws a waterfall along the value axis, each step under the one before', () => {
    const el = draw({
      chart: { type: 'waterfall' }, xAxis: { categories: ['Start', 'Up', 'Down', 'End'] },
      series: [{ name: 'W', dataLabels: { enabled: true }, data: [{ y: 100, isTotal: true }, { y: 40 }, { y: -60 }, { isSum: true }] }],
    } as ChartOptions);
    expectInside(el, '.facet-waterfall');
    const [start, up, down, end] = rects(el, '.facet-waterfall rect.facet-point');
    expect(up.x).toBeCloseTo(start.x + start.width, 3);
    expect(down.x + down.width).toBeCloseTo(up.x + up.width, 3);
    expect(end.x + end.width).toBeCloseTo(down.x, 3);
    expect([start, up, down, end].map((r) => r.y)).toEqual([start, up, down, end].map((r) => r.y).sort((a, b) => a - b));
    expect(up.width / start.width).toBeCloseTo(0.4, 3);
    // The rise's label is past its right end, the fall's past its left end.
    const labels = [...el.querySelectorAll('.facet-waterfall text')];
    expect(num(labels[1], 'x')).toBeGreaterThan(up.x + up.width);
    expect(num(labels[2], 'x')).toBeLessThan(down.x);
  });

  it('draws candlesticks lying down', () => {
    const el = draw({ chart: { type: 'candlestick' }, xAxis: { categories: ['Mon', 'Tue'] },
      series: [{ name: 'C', data: [{ open: 20, high: 40, low: 10, close: 35 }, { open: 35, high: 38, low: 15, close: 18 }] }] } as ChartOptions);
    expectInside(el, '.facet-candlestick');
    const wick = el.querySelector('.facet-candlestick line')!;
    expect(num(wick, 'y1')).toBe(num(wick, 'y2'));
    const [body] = rects(el, '.facet-candlestick rect');
    expect(body.width / Math.abs(num(wick, 'x2') - num(wick, 'x1'))).toBeCloseTo(0.5, 3);
    expect(body.y + body.height / 2).toBeCloseTo(num(wick, 'y1'), 3);
  });

  it('draws histogram bars from the left', () => {
    const el = draw({ chart: { type: 'histogram' }, series: [{ name: 'H', bins: 3, data: [1, 2, 2, 3, 3, 3, 3] }] } as ChartOptions);
    expectInside(el, '.facet-histogram');
    const bars = rects(el, '.facet-histogram rect');
    expect(new Set(bars.map((b) => b.x)).size).toBe(1);
    expect(bars[2].width).toBeCloseTo(bars[0].width * 4, 3);
  });

  it('places bubbles, ranges and slopes with the value across', () => {
    const point = (o: ChartOptions, selector: string) => {
      const read = (inv: boolean) => [...draw(o, inv).querySelectorAll(selector)].map((c) => [num(c, 'cx'), num(c, 'cy')]);
      const [flat, up] = [read(true), read(false)];
      expect(flat.length).toBe(up.length);
      expect(flat.length).toBeGreaterThan(1);
      // Larger values stand further right, where they stood higher.
      const order = (v: number[]) => v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
      expect(order(flat.map((p) => p[0]))).toEqual(order(up.map((p) => -p[1])));
      return flat;
    };
    const bubble = { chart: { type: 'bubble' }, series: [{ name: 'B', data: [{ x: 1, y: 30, z: 4 }, { x: 9, y: 80, z: 9 }] }] } as ChartOptions;
    point(bubble, '.facet-bubble circle');
    const range = { chart: { type: 'arearange' }, xAxis: { categories: ['A', 'B', 'C'] }, series: [{ name: 'R', data: [{ low: 1, high: 5 }, { low: 3, high: 9 }, { low: 2, high: 6.5 }] }] } as ChartOptions;
    point(range, '.facet-arearange circle');
    const slope = { chart: { type: 'slope' }, xAxis: { categories: ['A', 'B'] }, series: [{ name: 'S', data: [10, 60] }] } as ChartOptions;
    point(slope, '.facet-slope circle');
    for (const [o, s] of [[bubble, '.facet-bubble'], [range, '.facet-arearange'], [{ ...range, chart: { type: 'areasplinerange' } } as ChartOptions, '.facet-arearange'], [slope, '.facet-slope']] as const) expectInside(draw(o), s);
  });

  it('puts an annotation on its bar, on either value axis', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = draw({
      chart: { type: 'bar' }, xAxis: { categories: ['A', 'B', 'C'] }, yAxis: [{}, { opposite: true }],
      series: [{ name: 'One', data: [10, 40, 20] }, { name: 'Two', yAxis: 1, data: [1000, 3000, 9000] }],
      annotations: [{ x: 'B', y: 40, shape: 'circle' }, { x: 'C', y: 9000, yAxis: 1, shape: 'circle' }],
    } as ChartOptions);
    const [first, second] = [...el.querySelectorAll('.facet-annotation-anchor')];
    const tip = (series: number, i: number) => {
      const box = el.querySelectorAll('.facet-series')[series].querySelectorAll('.facet-point')[i];
      const d = [...(box.getAttribute('d') ?? '').matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => Number(m[1]));
      return d.length ? Math.max(...d) : num(box, 'x') + num(box, 'width');
    };
    expect(num(first, 'cx')).toBeCloseTo(tip(0, 1), 0);
    expect(num(second, 'cx')).toBeCloseTo(tip(1, 2), 0);
    expect(num(second, 'cy')).toBeGreaterThan(num(first, 'cy'));
    warn.mockRestore();
  });
});
