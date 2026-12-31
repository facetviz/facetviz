import { beforeEach, describe, expect, it } from 'vitest';
import { FacetCard, FacetViz } from '../src/index.js';
import type { ChartOptions } from '../src/core/options.js';

let el: HTMLElement;
let size: { width: number; height: number };
beforeEach(() => {
  document.body.innerHTML = '';
  el = document.createElement('div');
  size = { width: 600, height: 400 };
  Object.defineProperty(el, 'clientWidth', { get: () => size.width });
  Object.defineProperty(el, 'clientHeight', { get: () => size.height });
  document.body.appendChild(el);
});

const options = (over: Partial<ChartOptions> = {}): ChartOptions => ({
  series: [{ type: 'line', name: 'S', data: [1, null, 3] }],
  ...over,
  chart: { animation: false, ...over.chart },
});
const picture = () => el.innerHTML.replace(/data-fv-chart="\d+"|(id|clip-path)="[^"]*"/g, '');

describe('update() with null', () => {
  it('draws as if the option had never been given', () => {
    const chart = new FacetViz(el, options());
    const plain = picture();
    chart.update({ yAxis: { min: -50, title: { text: 'Sales' } }, title: { text: 'T' }, colors: ['#123456'], legend: { enabled: true, align: 'left' } });
    expect(picture()).not.toBe(plain);
    chart.update({ yAxis: { min: null, title: null }, title: null, colors: null, legend: null });
    expect(picture()).toBe(plain);
  });

  it('clears one setting of a group and keeps the others', () => {
    const chart = new FacetViz(el, options({ yAxis: { min: 0, max: 90 } }));
    chart.update({ yAxis: { max: null } });
    expect(chart.options.yAxis).toMatchObject({ min: 0 });
    expect(chart.options.yAxis).not.toHaveProperty('max');
  });

  it('leaves undefined alone, and keeps gaps in the data', () => {
    const chart = new FacetViz(el, options({ title: { text: 'Kept' } }));
    chart.update({ title: undefined, series: [{ data: [4, null, 6] }] });
    expect(chart.options.title!.text).toBe('Kept');
    expect(chart.options.series[0].data).toEqual([4, null, 6]);
  });

  it('works in a batch, and is undone when the batch fails', () => {
    const chart = new FacetViz(el, options({ title: { text: 'Kept' } }));
    expect(() => chart.batchUpdate((c) => {
      c.update({ title: null });
      throw new Error('no');
    })).toThrow('no');
    chart.update({});
    expect(chart.options.title!.text).toBe('Kept');
    chart.batchUpdate((c) => c.update({ title: null }));
    expect(chart.options.title!.text).toBeUndefined();
  });

  it('clears options of a card too', () => {
    const card = new FacetCard(el, { value: 5, label: 'Orders' });
    card.update({ label: null });
    expect(el.textContent).not.toContain('Orders');
    expect(el.textContent).toContain('5');
  });
});

describe('setSize()', () => {
  it('fixes the size, and with nothing given follows the container again', () => {
    const chart = new FacetViz(el, options());
    chart.setSize(300, 200);
    size = { width: 500, height: 350 };
    chart.reflow();
    expect(chart.size).toEqual({ width: 300, height: 200 });
    chart.setSize();
    expect(chart.size).toEqual({ width: 500, height: 350 });
    size = { width: 450, height: 320 };
    chart.reflow();
    expect(chart.size).toEqual({ width: 450, height: 320 });
  });

  it('can hand back one side only', () => {
    const chart = new FacetViz(el, options());
    chart.setSize(300, 200);
    chart.setSize(null, 250);
    expect(chart.size).toEqual({ width: 600, height: 250 });
  });

  it('is undone by clearing chart.width and chart.height as well', () => {
    const chart = new FacetViz(el, options({ chart: { width: 200, height: 100 } }));
    chart.update({ chart: { width: null, height: null } });
    expect(chart.size).toEqual({ width: 600, height: 400 });
  });
});
