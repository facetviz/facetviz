import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChartOptions } from '../src/core/options.js';

/** A fresh copy of the library per test: each old name warns once per page. */
async function load() {
  vi.resetModules();
  return import('../src/index.js');
}

const base = (over: Partial<ChartOptions> = {}): ChartOptions => ({
  series: [{ type: 'column', name: 'S', data: [3, 7] }],
  ...over,
  chart: { width: 400, height: 300, animation: false, ...over.chart },
});

describe('options under their names before 0.4', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let el: HTMLElement;
  // The first load compiles the whole library, which can take longer than a test
  // may on a busy computer. After it, a fresh copy takes a few milliseconds.
  beforeAll(load, 60_000);
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    el = document.createElement('div');
    document.body.appendChild(el);
  });
  afterEach(() => {
    warn.mockRestore();
    el.remove();
  });

  const draw = async (over: Partial<ChartOptions>) => {
    const { FacetViz } = await load();
    el.innerHTML = '';
    new FacetViz(el, base(over));
    return el.innerHTML.replace(/fv-[\w-]+|data-fv-chart="\d+"/g, '');
  };

  it.each<[string, Partial<ChartOptions>, Partial<ChartOptions>]>([
    ['xAxis.visible', { xAxis: { visible: false } }, { xAxis: { enabled: false } }],
    ['yAxis.visible', { yAxis: [{ visible: false }] }, { yAxis: [{ enabled: false }] }],
    ['chart.colors', { colors: ['#111'], chart: { colors: ['#abc'] } }, { colors: ['#abc'] }],
    ['yAxis.range.start / end', { yAxis: { range: { mode: 'fixed', start: 0, end: 20 } } }, { yAxis: { min: 0, max: 20 } }],
    ['chart.responsive', { chart: { width: 90, height: 90, responsive: false } }, { chart: { width: 90, height: 90, autoCompact: false } }],
    ['canvas', { canvas: { axes: { 'yAxis[0]': { min: -50 } } } }, { layout: { axes: { 'yAxis[0]': { min: -50 } } } }],
    ['yAxis.range.includeZero', { yAxis: { range: { includeZero: false } } }, { yAxis: { startOnZero: false } }],
  ])('%s draws as its new name does, and says so once', async (old, before, now) => {
    const expected = await draw(now);
    expect(warn).not.toHaveBeenCalled();
    expect(expected).not.toBe(await draw({}));
    expect(await draw(before)).toBe(expected);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain(`\`${old}\` is now`);
  });

  it('warns once a page, not once a chart, and leaves the given options alone', async () => {
    const { FacetViz } = await load();
    const options = base({ xAxis: { visible: false } });
    const copy = structuredClone(options);
    new FacetViz(el, options);
    const chart = new FacetViz(el, options);
    chart.update({ xAxis: { visible: true } });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(options).toEqual(copy);
    expect((chart.options.xAxis as { enabled?: boolean }).enabled).toBe(true);
  });

  it('takes the new name when both are given', async () => {
    expect(await draw({ xAxis: { visible: false, enabled: true } })).toBe(await draw({}));
  });

  it('reads old names in responsive rules, header levels and field labels', async () => {
    const { currentNames } = await import('../src/core/option-names.js');
    expect(currentNames({
      canvas: { headers: { Region: { visible: false } }, fieldLabels: { rows: { visible: true } }, axes: { 'yAxis[0]': { visible: false } } },
      panes: [{ yAxis: { visible: false } }, {}],
      responsive: [{ condition: { maxWidth: 1 }, options: { yAxis: { visible: false } } }],
    } as Partial<ChartOptions>)).toEqual({
      layout: { headers: { Region: { enabled: false } }, fieldLabels: { rows: { enabled: true } }, axes: { 'yAxis[0]': { enabled: false } } },
      panes: [{ yAxis: { enabled: false } }, {}],
      responsive: [{ condition: { maxWidth: 1 }, options: { yAxis: { enabled: false } } }],
    });
  });

  it("still shows an axis a table cell's chart asked for by the old name", async () => {
    const { FacetTable } = await load();
    const table = new FacetTable(el, {
      columns: [{ key: 'v', chart: { options: { yAxis: { visible: true } } } }],
      rows: [{ v: [1, 2, 3] }],
    });
    expect((table.charts[0].options.yAxis as { enabled?: boolean }).enabled).toBe(true);
  });

  it("still shows an axis a card's chart asked for by the old name", async () => {
    const { FacetCard } = await load();
    const card = new FacetCard(el, { value: 1, chart: { yAxis: { visible: true }, series: [{ data: [1, 2] }] } });
    expect((card.chart!.options.yAxis as { enabled?: boolean }).enabled).toBe(true);
  });

  it('calls event handlers given by their old names', async () => {
    const { FacetViz } = await load();
    const [canvasClick, partClick] = [vi.fn(), vi.fn()];
    for (const events of [{ canvasClick }, { partClick }]) new FacetViz(el, base({ chart: { width: 400, height: 300, events } }));
    el.querySelectorAll('[data-fv-kind="axis"][data-fv-id="yAxis[0]"]').forEach((axis) => axis.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(canvasClick).toHaveBeenCalledTimes(1);
    expect(partClick).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('gives nothing to warn about without old names', async () => {
    const { currentNames } = await import('../src/core/option-names.js');
    const options = base({ xAxis: [{}, {}], layout: { axes: {}, headers: {} }, panes: [{}], responsive: [] });
    expect(currentNames(options)).toBe(options);
  });
});
