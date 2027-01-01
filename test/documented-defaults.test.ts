/**
 * The defaults docs/API.md states: setting an option to its documented default
 * must draw exactly what leaving it out draws.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';

type Json = Record<string, any>;
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const base = (type: string, more: Json = {}): Json => ({
  chart: { type, animation: false },
  title: { text: 'Title' },
  subtitle: { text: 'Subtitle' },
  xAxis: { categories: months, title: { text: 'Month' } },
  yAxis: { title: { text: 'Value' }, plotLines: [{ value: 5, label: { text: 'Line' } }], plotBands: [{ from: 2, to: 4, label: { text: 'Band' } }] },
  series: [
    { name: 'A', data: [3, 7, 5, 9, 4, 6], dataLabels: { enabled: true, allowOverlap: true }, marker: { enabled: true } },
    { name: 'B', data: [2, 4, 8, 3, 6, 1] },
  ],
  ...more,
});
const cartesian = ['line', 'column', 'bar', 'area', 'scatter'].map((type) => base(type));
const minor = base('line');
minor.yAxis.minorTickInterval = 1;
const polar = base('column', { yAxis: {} });
polar.chart.polar = true;
const pie = base('donut', { series: [{ type: 'donut', innerSize: 0.6, centerLabel: { enabled: true }, data: [{ name: 'a', y: 3 }, { name: 'b', y: 5 }] }] });
const gauge = { chart: { type: 'gauge', animation: false }, series: [{ name: 'G', data: [42], markers: [{ value: 80 }] }] };
const dumbbell = { chart: { type: 'dumbbell', animation: false }, series: [{ data: [{ x: 'a', low: 1, high: 4 }, { x: 'b', low: 2, high: 5 }] }] };
const radialbar = base('radialbar', { yAxis: {} });
const jitter = base('jitter', { yAxis: {} });
const trellis = {
  chart: { type: 'column', animation: false },
  trellis: { rows: 'r', columns: 'c' },
  series: [{ name: 'S', data: ['p', 'q'].flatMap((r) => ['u', 'v'].flatMap((c) => ['x', 'y'].map((x, i) => ({ x, y: i + 1 + (r === 'q' ? 5 : 0), custom: { r, c } })))) }],
};

/** Each table with defaults: where its options go, and the charts to try them on. */
const TABLES: Record<string, [paths: string[], charts: Json[]]> = {
  '### ChartOptions.chart': [['chart'], [...cartesian, polar]],
  '### Title & subtitle': [['title', 'subtitle'], cartesian],
  '## AxisOptions': [['xAxis', 'yAxis'], [...cartesian, minor]],
  '### Axis labels': [['xAxis.labels', 'yAxis.labels'], cartesian],
  '### Axis titles': [['xAxis.title', 'yAxis.title'], cartesian],
  '### PlotLineOptions': [['yAxis.plotLines.0'], cartesian],
  '### PlotBandOptions': [['yAxis.plotBands.0'], cartesian],
  '## SeriesOptions': [['series.0'], [...cartesian, radialbar, jitter, dumbbell]],
  '### Dumbbell options': [['series.0'], [dumbbell]],
  '### Gauge options': [['series.0'], [gauge]],
  '#### GaugeMarkerOptions': [['series.0.markers.0'], [gauge]],
  '### MarkerOptions': [['series.0.marker'], [cartesian[0], cartesian[4]]],
  '### DataLabelOptions': [['series.0.dataLabels', 'series.1.dataLabels'], cartesian],
  '### PieCenterLabelOptions': [['series.0.centerLabel'], [pie]],
  '### HoverStateOptions': [['series.0.states.hover'], cartesian],
  '## TooltipOptions': [['tooltip'], cartesian],
  '### Locale': [['locale'], cartesian],
  '## LegendOptions': [['legend'], cartesian],
  '## TrellisOptions': [['trellis'], [trellis]],
  '### Interactivity options (`chart`)': [['chart'], cartesian],
  '### Accessibility': [['accessibility'], cartesian],
};

function draw(options: Json): string {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: 600 });
  Object.defineProperty(el, 'clientHeight', { value: 400 });
  document.body.replaceChildren(el);
  const chart = new FacetViz(el, options as never);
  const points = el.querySelectorAll('.facet-point');
  points[1]?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
  const html = el.innerHTML
    .replace(/(data-fv-chart="|facet-[a-z-]*-)\d+/g, '$1n') // ids
    .replace(/ (fill-)?opacity="1"/g, '') // the same as none
    .replace(/#ffffff/g, '#fff');
  chart.destroy();
  return html;
}

/** What each chart draws as it is: the same for every option tried on it. */
const asIs = new Map<Json, string>();
function drawAsIs(options: Json): string {
  if (!asIs.has(options)) asIs.set(options, draw(structuredClone(options)));
  return asIs.get(options)!;
}

function withOption(options: Json, path: string, key: string, value: unknown): Json {
  const copy = structuredClone(options);
  let at = copy;
  for (const part of path.split('.')) at = at[part] ??= {};
  at[key] = value;
  return copy;
}

/** Whether a chart sets this option itself. */
function has(options: Json, path: string, key: string): boolean {
  return path.split('.').reduce<any>((at, part) => at?.[part], options)?.[key] !== undefined;
}

const rows: [string, string, unknown][] = [];
let table = '';
for (const line of readFileSync('docs/API.md', 'utf8').split('\n')) {
  if (line.startsWith('#')) table = line.trim();
  if (!TABLES[table]) continue;
  const cells = line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
  const [, key] = /^`(\w+)`$/.exec(cells[0] ?? '') ?? [];
  const [, code] = /^`([^`]+)`$/.exec(cells[2] ?? '') ?? [];
  if (!key || !code) continue;
  try { rows.push([table, key, new Function(`return (${code})`)()]); } catch { /* words, not a value */ }
}

describe('documented defaults', () => {
  it.each(rows)('%s %s', (name, key, value) => {
    const [paths, charts] = TABLES[name];
    const wrong = paths.flatMap((path) => charts
      .filter((options) => !has(options, path, key))
      .filter((options) => draw(withOption(options, path, key, value)) !== drawAsIs(options))
      .map((options) => `${path}.${key} (${options.chart.type})`));
    expect(wrong).toEqual([]);
  }, 30_000); // Dozens of charts: slow on a busy computer.
});
