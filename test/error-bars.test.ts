import { afterEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions, type SeriesOptions } from '../src/index.js';

afterEach(() => { document.body.innerHTML = ''; });
const col = (name: string, extra: Partial<SeriesOptions> = {}) => ({ name, data: [5, 6], ...extra }) as SeriesOptions;
const err = (name: string) => ({ name, type: 'errorbar', data: [{ low: 4, high: 6 }, { low: 5, high: 7 }] }) as SeriesOptions;

/** Each series' middle along the category axis, at the first category. */
function middles(series: SeriesOptions[], chartOptions: ChartOptions['chart'] = {}, hide: number[] = []) {
  const el = document.body.appendChild(document.createElement('div'));
  const chart = new FacetViz(el, {
    chart: { type: 'column', width: 600, height: 400, animation: false, ...chartOptions },
    xAxis: { categories: ['A', 'B'] }, series,
  });
  for (const i of hide) chart.series[i].visible = false;
  if (hide.length) chart.setSize(600, 401);
  const flat = chartOptions?.type === 'bar' || chartOptions?.inverted;
  const [at, size, end] = flat ? ['y', 'height', 'y1'] : ['x', 'width', 'x1'];
  const out: Record<string, number> = {};
  for (const g of el.querySelectorAll('.facet-series')) {
    const p = g.querySelector('.facet-point')!;
    const n = (a: string) => Number(p.getAttribute(a));
    out[g.classList[2]] = p.tagName === 'line' ? n(end) : n(at) + n(size) / 2;
  }
  return out;
}

describe('error bars', () => {
  it('stand on their column, which keeps its width', () => {
    const m = middles([col('A'), err('EA')]);
    expect(m.EA).toBeCloseTo(m.A, 5);
    expect(m.A).toBeCloseTo(middles([col('A')]).A, 5);
  });

  it('pair up in either order, with columns of any width, and lying down', () => {
    for (const chart of [{}, { type: 'bar' }, { inverted: true }] as ChartOptions['chart'][])
      for (const series of [
        [col('A'), col('B'), err('EA'), err('EB')],
        [col('A'), err('EA'), col('B'), err('EB')],
        [col('A', { columnWidth: 12 }), col('B', { columnWidth: 12 }), err('EA'), err('EB')],
      ]) {
        const m = middles(series, chart);
        expect(m.EA).toBeCloseTo(m.A, 5);
        expect(m.EB).toBeCloseTo(m.B, 5);
        expect(m.A).not.toBeCloseTo(m.B, 0);
      }
  });

  it('belong to the column before when there are fewer', () => {
    const m = middles([col('A'), col('B'), err('EB'), col('C')]);
    expect(m.EB).toBeCloseTo(m.B, 5);
  });

  it('keep to their column when another is hidden', () => {
    const m = middles([col('A'), col('B'), err('EA'), err('EB')], {}, [0, 2]);
    expect(m.EB).toBeCloseTo(m.B, 5);
  });

  it('stand on a stack, and on their own without columns', () => {
    const m = middles([col('A', { stacking: 'normal' }), col('B', { stacking: 'normal' }), err('E')]);
    expect(m.E).toBeCloseTo(m.B, 5);
    const alone = middles([err('E1'), err('E2')]);
    expect(alone.E2).toBeGreaterThan(alone.E1);
  });
});
