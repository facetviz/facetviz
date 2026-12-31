import { afterEach, describe, expect, it } from 'vitest';
import { FacetViz, pivotData, type ChartOptions } from '../src/index.js';

const container = () => document.body.appendChild(document.createElement('div'));
afterEach(() => { document.body.innerHTML = ''; });

describe('bad or missing data', () => {
  it('counts an invalid date as blank in a pivot', () => {
    const rows = [
      { day: new Date('2026-01-01T00:00:00Z'), kind: 'a', n: 1 },
      { day: new Date('not a date'), kind: 'a', n: 2 },
      { day: null, kind: 'a', n: 3 },
    ];
    const byRow = pivotData(rows, { rows: ['day'], columns: ['kind'], measures: [{ key: 'n', aggregate: 'sum' }] });
    expect(byRow.rows).toHaveLength(2);
    const byColumn = pivotData(rows, { rows: ['kind'], columns: ['day'], measures: [{ key: 'n', aggregate: 'sum' }] });
    expect(byColumn.columns.map((c) => c.header)).toContain('(blank)');
    expect(Object.values(byColumn.rows[0])).toEqual(expect.arrayContaining([1, 5]));
  });

  it('draws an empty chart without series or data, and fills it later', () => {
    const chart = new FacetViz(container(), { title: { text: 'Soon' } } as ChartOptions);
    expect(chart.series).toHaveLength(0);
    chart.setData(0, [1]);
    chart.update({ series: [{ name: 'A' }] } as Partial<ChartOptions>);
    expect(chart.series[0].points).toHaveLength(0);
    chart.addPoint(0, 4);
    expect(chart.series[0].points.map((p) => p.y)).toEqual([4]);
    for (const type of ['column', 'pie', 'histogram', 'sankey', 'heatmap', 'treemap', 'radar', 'gauge'] as const)
      expect(() => new FacetViz(container(), { chart: { type }, series: [{ name: 'A' }] } as ChartOptions)).not.toThrow();
  });

  it('says what is wrong when series or data is not a list', () => {
    expect(() => new FacetViz(container(), { series: {} } as never)).toThrow('series must be an array');
    expect(() => new FacetViz(container(), { series: [{ data: 5 }] } as never)).toThrow('series[0].data must be an array');
  });
});
