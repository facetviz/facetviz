import { afterEach, describe, expect, it } from 'vitest';
import { FacetViz, type AxisOptions, type ChartOptions } from '../src/index.js';

afterEach(() => { document.body.innerHTML = ''; });
const draw = (options: ChartOptions) => {
  const el = document.body.appendChild(document.createElement('div'));
  const chart = new FacetViz(el, { ...options, chart: { width: 600, height: 400, animation: false, ...options.chart } });
  return { el, chart, has: (s: string) => !!el.querySelector(s) };
};
const mouse = (type: string, target: EventTarget, x: number, y: number) =>
  target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true }));
const drag = (el: Element, x0: number, x1: number) => {
  mouse('mousedown', el.querySelector('.facet-zoom-overlay')!, x0, 150);
  mouse('mousemove', window, x1, 150);
  mouse('mouseup', window, x1, 150);
};
const x = (chart: FacetViz) => { const { min, max } = chart.options.xAxis as AxisOptions; return { min, max }; };

describe('drill-down', () => {
  const options: ChartOptions = {
    chart: { type: 'column' }, title: { text: 'All' },
    series: [{ name: 'Regions', data: [{ name: 'West', y: 5, drilldown: 'west' }, { name: 'East', y: 3 }] }],
    drilldown: { series: [{ id: 'west', name: 'West cities', type: 'column', data: [{ name: 'A', y: 2 }, { name: 'B', y: 3 }] }] },
  };
  const drilled = () => {
    const c = draw(options);
    c.el.querySelector('.facet-series .facet-point')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(c.chart.series[0].name).toBe('West cities');
    return c;
  };

  it('ends when the data is replaced', () => {
    const a = drilled();
    a.chart.setData(0, [{ name: 'North', y: 1 }]);
    expect(a.has('.facet-drillup')).toBe(false);
    expect(a.chart.series[0].name).toBe('Regions');
    const b = drilled();
    b.chart.update({ series: [{ name: 'New', data: [1] }] });
    expect(b.has('.facet-drillup')).toBe(false);
    const c = drilled();
    c.chart.batchUpdate((chart) => { chart.setSize(500, 300); chart.setData(0, [1]); });
    expect(c.has('.facet-drillup')).toBe(false);
  });

  it('stays through a resize and an appended point, and goes back to current data', () => {
    const { chart, has } = drilled();
    chart.setSize(500, 300);
    chart.addPoint(0, { name: 'South', y: 9 });
    expect(chart.series[0].name).toBe('West cities');
    expect(has('.facet-drillup')).toBe(true);
    chart.drillUp();
    expect(chart.series[0].points).toHaveLength(3);
    expect(chart.options.title?.text).toBe('All');
    expect(has('.facet-drillup')).toBe(false);
  });
});

describe('zoom', () => {
  const options: ChartOptions = {
    chart: { type: 'line', zoom: 'x' }, xAxis: { min: 1, max: 9 },
    series: [{ name: 'A', data: Array.from({ length: 11 }, (_, i) => [i, i] as [number, number]) }],
  };

  it("shows Reset zoom for a zoom only, and gives back the axis's own limits", () => {
    const { el, chart, has } = draw(options);
    expect(has('.facet-zoom-reset')).toBe(false);
    drag(el, 200, 400);
    drag(el, 250, 350);
    const zoomed = x(chart);
    expect(zoomed.min).toBeGreaterThan(1);
    expect(has('.facet-zoom-reset')).toBe(true);
    chart.addPoint(0, [11, 11]);
    expect(x(chart)).toEqual(zoomed);
    expect(has('.facet-zoom-reset')).toBe(true);
    el.querySelector('.facet-zoom-reset')!.dispatchEvent(new MouseEvent('click'));
    expect(x(chart)).toEqual({ min: 1, max: 9 });
    expect(has('.facet-zoom-reset')).toBe(false);
  });

  it('is over when the axis is set', () => {
    const { el, chart, has } = draw(options);
    drag(el, 200, 400);
    chart.update({ xAxis: { min: 2, max: 8 } });
    expect(x(chart)).toEqual({ min: 2, max: 8 });
    expect(has('.facet-zoom-reset')).toBe(false);
  });
});

describe('hidden items', () => {
  it('are remembered by name', () => {
    const { el, chart } = draw({ chart: { type: 'pie' }, series: [{ name: 'P', data: [{ name: 'A', y: 1 }, { name: 'B', y: 2 }, { name: 'C', y: 3 }] }] });
    el.querySelectorAll('.facet-legend-item')[1].dispatchEvent(new MouseEvent('click'));
    const hidden = () => chart.series[0].points.filter((p) => chart.series[0].hiddenPoints.has(p.index)).map((p) => p.name);
    expect(hidden()).toEqual(['B']);
    chart.setData(0, [{ name: 'B', y: 2 }, { name: 'D', y: 4 }, { name: 'A', y: 1 }]);
    expect(hidden()).toEqual(['B']);
    chart.setData(0, [{ name: 'D', y: 4 }, { name: 'A', y: 1 }]);
    expect(hidden()).toEqual([]);
  });

  it('tells series with the same name apart', () => {
    const { el, chart } = draw({ series: [{ name: 'S', data: [1] }, { name: 'S', data: [2] }] });
    el.querySelectorAll('.facet-legend-item')[1].dispatchEvent(new MouseEvent('click'));
    chart.setData(0, [3]);
    expect(chart.series.map((s) => s.visible)).toEqual([true, false]);
  });
});
