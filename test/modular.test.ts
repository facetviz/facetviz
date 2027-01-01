import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

function container(): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: 600, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: 400, configurable: true });
  document.body.appendChild(el);
  return el;
}

describe.sequential('modular entrypoints', () => {
  // The first load compiles the library, which can take longer than a test may
  // on a busy computer.
  beforeAll(() => import('../src/index.js'), 60_000);
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.resetModules();
  });

  it('core starts renderer-free and a family import registers only its aliases', async () => {
    const core = await import('../src/core.js');
    expect(core.isSeriesTypeRegistered('line')).toBe(false);
    expect(core.isSeriesTypeRegistered('column')).toBe(false);
    expect(() => new core.FacetViz(container(), {
      chart: { type: 'line', animation: false },
      series: [{ data: [1, 2, 3] }],
    })).toThrow(/facetviz\/series/);

    await import('../src/entries/series/line.js');
    expect(core.isSeriesTypeRegistered('line')).toBe(true);
    expect(core.isSeriesTypeRegistered('spline')).toBe(true);
    expect(core.isSeriesTypeRegistered('step')).toBe(true);
    expect(core.isSeriesTypeRegistered('column')).toBe(false);
    expect(() => new core.FacetViz(container(), {
      chart: { type: 'line', animation: false },
      series: [{ data: [1, 2, 3] }],
    })).not.toThrow();
  });

  it('asks for the part of the library an option needs, until it is imported', async () => {
    const { FacetViz } = await import('../src/core.js');
    await import('../src/entries/series/line.js');
    const draw = (options: object) => () => new FacetViz(container(), {
      chart: { type: 'line', animation: false },
      series: [{ data: [1, 2, 3] }],
      ...options,
    });
    const polar = draw({ chart: { type: 'line', animation: false, polar: true } });
    expect(polar).toThrow('import "facetviz/layouts/polar"');
    const trellis = draw({ trellis: { columns: 'region' } });
    expect(trellis).toThrow('import "facetviz/layouts/small-multiples"');
    const nested = draw({ xAxis: { dimensions: ['year', 'month'] } });
    expect(nested).toThrow('import "facetviz/layouts/nested"');
    const panes = draw({ series: [{ data: [1], pane: 0 }, { data: [2], pane: 1 }] });
    expect(panes).toThrow('import "facetviz/layouts/panes"');
    const validated = draw({ validation: true });
    expect(validated).toThrow('import "facetviz/validation"');
    const table = draw({ accessibility: { dataTable: true } });
    expect(table).toThrow('import "facetviz/data-table"');

    await import('../src/entries/layouts/all.js');
    await import('../src/entries/validation.js');
    await import('../src/entries/data-table.js');
    for (const chart of [polar, trellis, nested, panes, validated, table]) expect(chart).not.toThrow();
  });

  it('the default entrypoint remains backward-compatible and registers all types', async () => {
    const full = await import('../src/index.js');
    for (const type of ['line', 'column', 'pie', 'sankey', 'gantt', 'sparkline'])
      expect(full.isSeriesTypeRegistered(type)).toBe(true);
  });
});
