import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FacetCard, FacetViz, validateChartOptions, type ChartOptions } from '../src/index.js';

const guide = readFileSync('docs/MIGRATION.md', 'utf8');

describe('names removed in 1.0', () => {
  // Each old name once, in every place it could stand.
  const old = {
    canvas: {},
    chart: {
      colors: ['red'],
      responsive: false,
      events: { canvasClick() {}, canvasDoubleClick() {}, canvasContextMenu() {}, canvasResize() {}, canvasNaturalSize() {} },
    },
    xAxis: { visible: false },
    yAxis: [{}, { range: { start: 0, end: 9, includeZero: true } }],
    panes: [{ yAxis: { visible: false } }],
    layout: { axes: { 'yAxis[0]': { visible: false } }, headers: { Region: { visible: false } }, fieldLabels: { rows: { visible: false } } },
    series: [{ data: [1] }],
  };
  const removed = validateChartOptions(old).issues.filter((issue) => issue.code === 'option.removed');

  it('are each reported by validation, with what to use', () => {
    expect(removed.map((issue) => issue.path)).toEqual([
      'canvas', 'chart.colors', 'chart.responsive',
      'chart.events.canvasClick', 'chart.events.canvasDoubleClick', 'chart.events.canvasContextMenu',
      'chart.events.canvasResize', 'chart.events.canvasNaturalSize',
      'xAxis.visible', 'yAxis[1].range.start', 'yAxis[1].range.end', 'yAxis[1].range.includeZero',
      'panes[0].yAxis.visible', 'layout.axes.yAxis[0].visible', 'layout.headers.Region.visible', 'layout.fieldLabels.rows.visible',
    ]);
    expect(removed[2]).toMatchObject({ severity: 'warning', suggestion: 'Use chart.autoCompact.' });
  });

  it('are all in the migration guide', () => {
    for (const { path, suggestion } of removed) {
      expect(guide, path).toMatch(new RegExp(`\\b${path.split('.').at(-1)}\\b`));
      expect(guide, suggestion).toContain(suggestion!.match(/^Use ([\w.]*\w)/)![1]);
    }
  });

  it('are not reported under their new names', () => {
    const now = { chart: { autoCompact: false }, layout: {}, xAxis: { enabled: false, range: { mode: 'independent' } }, series: [{ data: [1], visible: false }] };
    expect(validateChartOptions(now).issues.filter((issue) => issue.code === 'option.removed')).toEqual([]);
  });

  it('are reported from the options that TypeScript lets through', () => {
    const shared = { visible: false };
    const hidden = () => ({ visible: false });
    const warned: string[] = [];
    for (const options of [
      { chart: { responsive: false }, series: [{ type: 'line', data: [1] }] },
      { yAxis: hidden(), series: [{ type: 'line', data: [1] }] },
      { yAxis: { ...shared, min: 0 }, series: [{ type: 'line', data: [1] }] },
    ]) {
      const chart = { ...options, validation: { mode: 'silent', onIssue: (issue: { path: string }) => warned.push(issue.path) } } as ChartOptions;
      new FacetViz(document.createElement('div'), chart);
      new FacetCard(document.createElement('div'), { value: 1, chart });
    }
    expect(warned).toEqual(['chart.responsive', 'chart.responsive', 'yAxis.visible', 'yAxis.visible', 'yAxis.visible', 'yAxis.visible']);
  });

  it('are gone from the public types', () => {
    expect(readFileSync('api-report.txt', 'utf8')).not.toMatch(/@deprecated|\bCanvas(Options|ObjectEvent|ResizeEvent)\b|\bcanvas(Click|Resize)\b|includeZero/);
  });
});

describe('imports for facetviz/core', () => {
  it('has each one that the chart asks for, with its option', () => {
    const asked = [...readFileSync('src/core/chart.ts', 'utf8').matchAll(/part\("(layouts\/[\w-]+|validation)", "(`[\w.]+`)"\)/g)]
      .map(([, name, option]) => `| ${option} | \`facetviz/${name}\` |`);
    const table = guide.slice(guide.indexOf('## Imports for'), guide.indexOf('## Renamed options'));
    const rows = table.split('\n').filter((line) => line.startsWith('| `'));
    expect(rows.sort()).toEqual([...new Set(asked)].sort());
    expect(rows.length).toBeGreaterThan(0);
  });
});
