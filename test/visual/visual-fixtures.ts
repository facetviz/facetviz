import { FacetViz, type ChartOptions, type ChartType, type ThemeInput } from '../../src/index.ts';

const categories = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const baseChart = { width: 418, height: 278, animation: false, reflow: false } as const;
const stableTheme = { base: 'light', fontFamily: 'Arial, sans-serif' } as ThemeInput;
const DAY = 86_400_000;
const JAN_1_2026 = Date.UTC(2026, 0, 1);

type Fixture = { type: ChartType; options: ChartOptions; className?: string };

const fixture = (
  type: ChartType,
  options: Omit<ChartOptions, 'series'> & Pick<ChartOptions, 'series'>,
  className?: string,
): Fixture => ({
  type,
  className,
  options: {
    ...options,
    chart: { ...baseChart, type, ...options.chart },
    title: options.title ?? { text: type },
    theme: options.theme ?? stableTheme,
  },
});

const lineData = [3, 6, 4, 8, 5, 9];
const rangeData = categories.map((x, i) => [x, i - 2, i + 5] as [string, number, number]);

const box = (x: number, y: number, w: number, h: number): [number, number][] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const mapAreas = [
  { id: 'north', name: 'North', geometry: { type: 'Polygon', coordinates: [[[5, 50], [18, 47], [34, 50], [32, 60], [16, 62], [5, 50]], box(17, 52, 5, 4)] } },
  { id: 'west', name: 'West', geometry: { type: 'MultiPolygon', coordinates: [[[[5, 50], [18, 47], [17, 37], [8, 38], [5, 50]]], [box(-1, 40, 4, 4)]] } },
  { id: 'east', name: 'East', geometry: { type: 'Polygon', coordinates: [[[18, 47], [34, 50], [38, 40], [28, 38], [18, 47]]] } },
  { id: 'south', name: 'South', geometry: { type: 'Polygon', coordinates: [[[18, 47], [28, 38], [26, 34], [17, 37], [18, 47]]] } },
];

const fixtures: Fixture[] = [
  fixture('bar', { xAxis: { categories }, series: [{ name: 'North', data: [5, -3, 4, 7, 2, 6] }, { name: 'South', data: [2, 4, 6, 3, 5, 4] }] }),
  fixture('column', { xAxis: { categories }, series: [{ name: 'North', data: [5, 3, 4, 7, 2, 6] }, { name: 'South', data: [2, 4, 6, 3, 5, 4] }] }),
  fixture('arearange', { xAxis: { categories }, series: [{ name: 'Range', data: rangeData }] }),
  fixture('areasplinerange', { xAxis: { categories }, series: [{ name: 'Range', data: rangeData }] }),
  fixture('line', { xAxis: { categories }, series: [{ name: 'Trend', marker: { enabled: true }, data: lineData }] }),
  fixture('spline', { xAxis: { categories }, series: [{ name: 'Trend', marker: { enabled: true }, data: lineData }] }),
  fixture('step', { xAxis: { categories }, series: [{ name: 'Trend', marker: { enabled: true }, data: lineData }] }),
  fixture('area', { xAxis: { categories }, series: [{ name: 'Actual', data: lineData }, { name: 'Forecast', data: [2, 3, 5, 4, 7, 6] }] }),
  fixture('areaspline', { xAxis: { categories }, series: [{ name: 'Actual', data: lineData }, { name: 'Forecast', data: [2, 3, 5, 4, 7, 6] }] }),
  fixture('pie', { series: [{ name: 'Share', dataLabels: { enabled: true }, data: [{ name: 'Alpha', y: 38 }, { name: 'Beta', y: 27 }, { name: 'Gamma', y: 21 }, { name: 'Delta', y: 14 }] }] }),
  fixture('donut', { series: [{ name: 'Share', innerSize: '45%', dataLabels: { enabled: true }, data: [{ name: 'Alpha', y: 38 }, { name: 'Beta', y: 27 }, { name: 'Gamma', y: 21 }, { name: 'Delta', y: 14 }] }] }),
  fixture('scatter', { xAxis: { title: { text: 'x' } }, yAxis: { title: { text: 'y' } }, series: [{ name: 'Samples', data: [[1, 2], [2, 5], [3, 3], [4, 8], [5, 6], [6, 9]] }] }),
  fixture('path', { xAxis: { title: { text: 'Unemployment %' } }, yAxis: { title: { text: 'Inflation %' } }, series: [{ name: 'Economy', dataLabels: { enabled: true, formatter: (c) => String(c.name) }, data: [[4, 2, '2019'], [8, 1, '2020'], [5.5, 5, '2021'], [3.6, 8, '2022'], [3.7, 4, '2023'], [4.1, 3, '2024']].map(([x, y, name]) => ({ x, y, name })) }] } as ChartOptions),
  // Two shapes, the second with a hole.
  fixture('polygon', { series: [{ name: 'Zone A', data: [[1, 1], [4, 2], [3, 5], [1, 4]] }, { name: 'Zone B', data: [[5, 1], [9, 1], [9, 6], [5, 6], null, [6, 2], [8, 2], [8, 4], [6, 4]] }] }),
  fixture('jitter', { xAxis: { categories: ['A', 'B', 'C'] }, series: [{ name: 'Samples', data: ['A', 'B', 'C'].flatMap((x, xi) => [1, 3, 5, 7, 9].map((y, i) => ({ x, y: y + ((xi + i) % 3) }))) }] } as ChartOptions),
  fixture('boxplot', { xAxis: { categories: ['A', 'B', 'C', 'D'] }, series: [{ name: 'Distribution', data: [{ min: 2, q1: 4, median: 5, q3: 7, max: 9 }, { min: 1, q1: 3, median: 6, q3: 8, max: 11 }, { min: 3, q1: 5, median: 7, q3: 9, max: 12 }, { min: 2, q1: 6, median: 8, q3: 10, max: 14 }] }] }),
  fixture('dumbbell', { xAxis: { categories: ['A', 'B', 'C', 'D'] }, series: [{ name: 'Change', data: [['A', 20, 45], ['B', 35, 30], ['C', 10, 55], ['D', 40, 60]] }] }),
  fixture('lollipop', { xAxis: { categories }, series: [{ name: 'Change', dataLabels: { enabled: true }, data: [5, -3, 8, 6, -2, 4] }] }),
  fixture('slope', { xAxis: { categories: ['2020', '2026'] }, series: [{ name: 'Alpha', data: [30, 45] }, { name: 'Beta', data: [50, 32] }, { name: 'Gamma', data: [20, 38] }] }),
  fixture('bump', { xAxis: { categories: ['2022', '2023', '2024', '2025'] }, series: [{ name: 'Alpha', data: [90, 70, 60, 85] }, { name: 'Beta', data: [80, 85, 75, 60] }, { name: 'Gamma', data: [60, 75, 88, 90] }, { name: 'Delta', data: [40, null, 50, 70] }] }),
  fixture('butterfly', { xAxis: { categories: ['0–17', '18–34', '35–54', '55+'] }, series: [{ name: 'Left', data: [30, 42, 38, 24] }, { name: 'Right', data: [28, 40, 39, 31] }] }),
  fixture('columnrange', { xAxis: { categories }, series: [{ name: 'Temperature', data: rangeData }] }),
  fixture('tick', { xAxis: { categories }, series: [{ name: 'North', dataLabels: { enabled: true }, data: [5, 3, 4, 7, 2, 6] }, { name: 'South', data: [2, 4, 6, 3, 5, 4] }] }),
  fixture('radialbar', { series: [{ name: 'Goals', data: [{ name: 'Move', y: 80 }, { name: 'Exercise', y: 55 }, { name: 'Stand', y: 95 }] }] }),
  fixture('heatmap', { series: [{ name: 'Activity', data: ['Mon', 'Tue', 'Wed', 'Thu'].flatMap((x, xi) => ['AM', 'PM', 'Night'].map((y, yi) => ({ x, y, value: 20 + xi * 17 + yi * 11 }))) }] } as unknown as ChartOptions),
  fixture('bullet', { series: [{ name: 'KPIs', data: [{ name: 'Revenue', y: 275, target: 250, ranges: [150, 225, 300] }, { name: 'Profit', y: 22, target: 26, ranges: [20, 25, 30] }] }] }),
  fixture('candlestick', { xAxis: { categories }, series: [{ name: 'ACME', data: [{ x: 'Jan', open: 100, high: 108, low: 98, close: 106 }, { x: 'Feb', open: 106, high: 110, low: 101, close: 103 }, { x: 'Mar', open: 103, high: 105, low: 95, close: 97 }, { x: 'Apr', open: 97, high: 104, low: 96, close: 102 }, { x: 'May', open: 102, high: 112, low: 100, close: 110 }, { x: 'Jun', open: 110, high: 114, low: 107, close: 108 }] }] }),
  fixture('gauge', { series: [{ name: 'km/h', min: 0, max: 120, bands: [{ from: 0, to: 60, color: '#26a69a' }, { from: 60, to: 90, color: '#ffca28' }, { from: 90, to: 120, color: '#ef5350' }], data: [{ name: 'km/h', y: 82 }] }] }),
  fixture('waterfall', { xAxis: { categories: ['Start', 'Sales', 'Refunds', 'Services', 'Net'] }, series: [{ name: 'Flow', data: [{ x: 'Start', y: 120 }, { x: 'Sales', y: 80 }, { x: 'Refunds', y: -30 }, { x: 'Services', y: 45 }, { x: 'Net', isSum: true }] }] }),
  fixture('histogram', { series: [{ name: 'Observations', bins: 8, data: Array.from({ length: 64 }, (_, i) => ((i * 17) % 31) + ((i * 7) % 9) / 10) }] }),
  fixture('timeline', { legend: { enabled: false }, series: [{ name: 'Roadmap', data: [{ x: '2023', name: 'Kickoff' }, { x: '2024', name: 'Beta' }, { x: '2025', name: 'GA' }, { x: '2026', name: 'v2' }] }] }),
  fixture('funnel', { legend: { enabled: false }, series: [{ name: 'Users', data: [{ name: 'Visits', y: 1500 }, { name: 'Signups', y: 900 }, { name: 'Trials', y: 500 }, { name: 'Paid', y: 220 }] }] }),
  fixture('waffle', { series: [{ name: 'Energy', waffle: { total: 100 }, data: [{ name: 'Wind', y: 34 }, { name: 'Solar', y: 21.4 }, { name: 'Hydro', y: 12.6 }] }] }),
  fixture('treegraph', { series: [{ name: 'Org', data: [{ id: 'ceo', name: 'CEO' }, { id: 'cto', parent: 'ceo', name: 'CTO' }, { id: 'cfo', parent: 'ceo', name: 'CFO' }, { id: 'eng', parent: 'cto', name: 'Eng' }, { id: 'qa', parent: 'cto', name: 'QA' }, { id: 'fin', parent: 'cfo', name: 'Finance' }] }] }),
  fixture('bubble', { xAxis: { title: { text: 'GDP' } }, yAxis: { title: { text: 'Life expectancy' } }, series: [{ name: 'Countries', data: [{ x: 12, y: 72, z: 80 }, { x: 45, y: 81, z: 320 }, { x: 28, y: 76, z: 140 }, { x: 60, y: 83, z: 60 }, { x: 8, y: 65, z: 210 }] }] }),
  fixture('radar', { xAxis: { categories: ['Speed', 'Power', 'Range', 'Control', 'Stamina'] }, series: [{ name: 'Alpha', data: [8, 6, 7, 9, 5] }, { name: 'Bravo', data: [6, 8, 5, 6, 9] }] }),
  fixture('sunburst', { series: [{ name: 'Org', data: [{ id: 'eng', name: 'Eng' }, { id: 'fe', parent: 'eng', name: 'FE', value: 8 }, { id: 'be', parent: 'eng', name: 'BE', value: 12 }, { id: 'sales', name: 'Sales' }, { id: 'inside', parent: 'sales', name: 'Inside', value: 6 }, { id: 'field', parent: 'sales', name: 'Field', value: 5 }] }] }),
  // Nested frames, a blank cell that keeps its room, and an "Other" laid out last.
  fixture('treemap', { series: [{ name: 'Sales', data: [
    { id: 'tech', name: 'Technology' }, { id: 'phones', parent: 'tech', name: 'Phones', value: 32 }, { id: 'laptops', parent: 'tech', name: 'Laptops', value: 21 }, { id: 'audio', parent: 'tech', name: 'Audio', value: 9 },
    { id: 'home', name: 'Home' }, { id: 'chairs', parent: 'home', name: 'Chairs', value: 18 }, { id: 'tables', parent: 'home', name: 'Tables', value: 12, blank: true },
    { id: 'other', name: 'Other', value: 26, last: true },
  ] }] }),
  // Made-up areas: one with a hole, one with an island, one without data; and dots.
  fixture('map', { legend: { enabled: false }, series: [{ name: 'Regions', center: 'auto', features: mapAreas, data: [
    { key: 'north', color: '#2caffe', value: 40 }, { key: 'west', color: '#8fd3fe', value: 18 }, { key: 'east', color: '#544fc5', value: 63 },
    { name: 'Port', lon: 12, lat: 42, radius: 5, color: '#fe6a35' }, { name: 'Capital', lon: 27, lat: 52, radius: 9, color: '#fe6a35' },
  ] }] } as ChartOptions),
  // An opened node in two columns, a name cut short, and more nodes than fit.
  fixture('decomp', { legend: { enabled: false }, series: [{ name: 'Revenue', levels: ['Total', 'Region', 'Product'], data: [
    { level: 0, name: 'Revenue', y: 100, valueText: '$100K', opened: true },
    { level: 1, name: 'West', y: 46, valueText: '$46K', opened: true }, { level: 1, name: 'East', y: 34, valueText: '$34K' }, { level: 1, name: 'Returns', y: -12, valueText: '-$12K' },
    { level: 2, name: 'Phones', y: 15, valueText: '$15K' }, { level: 2, name: 'Conference room furniture', y: 12, valueText: '$12K' }, { level: 2, name: 'Audio', y: 8, valueText: '$8K' }, { level: 2, name: 'Desks', y: 5, valueText: '$5K' }, { level: 2, name: 'Lamps', y: 4, valueText: '$4K' }, { level: 2, name: 'Paper', y: 2, valueText: '$2K' },
  ] }] } as ChartOptions),
  fixture('sankey', { legend: { enabled: false }, series: [{ name: 'Flow', data: [{ from: 'Coal', to: 'Grid', weight: 40 }, { from: 'Solar', to: 'Grid', weight: 25 }, { from: 'Wind', to: 'Grid', weight: 20 }, { from: 'Grid', to: 'Homes', weight: 45 }, { from: 'Grid', to: 'Industry', weight: 40 }] }] }),
  fixture('calendar', { legend: { enabled: false }, series: [{ name: 'Commits', data: Array.from({ length: 84 }, (_, i) => ({ date: JAN_1_2026 + i * DAY, value: (i * 7 + i % 5) % 12 })) }] }),
  fixture('gantt', { legend: { enabled: false }, series: [{ name: 'Tasks', data: [{ name: 'Research', start: JAN_1_2026, end: JAN_1_2026 + 7 * DAY }, { name: 'Design', start: JAN_1_2026 + 7 * DAY, end: JAN_1_2026 + 19 * DAY }, { name: 'Build', start: JAN_1_2026 + 19 * DAY, end: JAN_1_2026 + 36 * DAY }, { name: 'Launch', start: JAN_1_2026 + 36 * DAY, end: JAN_1_2026 + 44 * DAY }] }] }),
  fixture('marimekko', { xAxis: { categories: ['Enterprise', 'SMB', 'Consumer'] }, series: [{ name: 'Alpha', data: [40, 20, 10] }, { name: 'Beta', data: [25, 30, 25] }, { name: 'Gamma', data: [15, 25, 45] }] }),
  fixture('errorbar', { chart: { type: 'column' }, xAxis: { categories }, series: [{ name: 'Mean', data: [5, 6, 4, 8, 7, 9] }, { type: 'errorbar', name: 'Error', color: '#333333', data: categories.map((x, i) => [x, [5, 6, 4, 8, 7, 9][i] - 1, [5, 6, 4, 8, 7, 9][i] + 1]) }] } as ChartOptions),
  fixture('sparkline', { chart: { width: 418, height: 92 }, series: [{ name: 'Trend', sparkline: { min: true, max: true }, data: [5, 8, 6, 9, 12, 10, 14, 13, 16] }] }, 'sparkline'),
];

const themeNames = ['light', 'dark', 'high-contrast', 'pastel'] as const;
const themeFixtures = themeNames.map((name) => fixture('column', {
  title: { text: `${name} theme` },
  xAxis: { categories: ['A', 'B', 'C', 'D'] },
  theme: { base: name, fontFamily: 'Arial, sans-serif' },
  series: [{ name: 'Primary', data: [3, 7, 5, 9] }, { name: 'Secondary', data: [6, 4, 8, 5] }],
}));

const params = new URLSearchParams(location.search);
const requestedType = params.get('type');
const requestedTheme = params.get('theme');
const mode = params.get('mode');
const root = document.querySelector<HTMLElement>('#fixtures')!;
const status = document.querySelector<HTMLElement>('#status')!;

function mount(id: string, label: string, item: Fixture, className = ''): FacetViz {
  const card = document.createElement('section');
  card.className = `fixture-card ${item.className ?? ''} ${className}`.trim();
  card.dataset.fixture = id;
  const heading = document.createElement('h1');
  heading.className = 'fixture-label';
  heading.textContent = label;
  const chart = document.createElement('div');
  chart.className = 'chart';
  card.append(heading, chart);
  root.append(card);
  return new FacetViz(chart, item.options);
}

if (requestedTheme) {
  const index = themeNames.indexOf(requestedTheme as (typeof themeNames)[number]);
  if (index < 0) throw new Error(`Unknown theme fixture: ${requestedTheme}`);
  mount(`theme-${requestedTheme}`, `${requestedTheme} theme`, themeFixtures[index]);
} else if (mode === 'responsive') {
  const item = fixture('line', {
    chart: { width: 218, height: 178, autoCompact: true },
    title: { text: 'Compact' },
    xAxis: { categories, title: { text: 'Month' } },
    yAxis: { title: { text: 'Value' } },
    series: [
      { name: 'Actual', data: lineData },
      { name: 'Plan', data: lineData.map((value) => value + 1) },
    ],
  });
  mount('responsive', 'responsive 218 × 178', item, 'compact');
} else if (mode === 'update') {
  const item = fixture('column', {
    title: { text: 'Live values' },
    xAxis: { categories: ['A', 'B', 'C', 'D'] },
    series: [{ name: 'Before', data: [3, 7, 5, 9] }],
  });
  const chart = mount('update', 'update state', item);
  const button = document.createElement('button');
  button.id = 'apply-update';
  button.textContent = 'Apply update';
  button.style.marginTop = '12px';
  button.addEventListener('click', () => {
    chart.update({ title: { text: 'Updated values' }, series: [{ name: 'After', data: [8, 4, 10, 6] }] });
    document.body.dataset.updated = 'true';
  });
  document.body.append(button);
} else if (mode === 'layout-features') {
  const item = fixture('column', {
    chart: {
      type: 'column',
      polar: true,
      polarInnerSize: '44%',
      polarInnerBackgroundColor: '#ffffff',
      polarGridLineMode: 'sector',
      width: 418,
      height: 330,
    },
    title: { text: 'Polar revenue', margin: 8 },
    xAxis: {
      categories: ['North', 'East', 'South', 'West'],
      labels: { maxWidth: 70, position: 'inner', offset: 10 },
      title: { text: 'Region', position: 'center' },
    },
    yAxis: { title: { text: 'Revenue', margin: 10 } },
    annotations: [{
      x: 'East',
      y: 8,
      text: 'Peak',
      shape: 'callout',
      dx: 14,
      dy: -18,
    }],
    series: [
      { name: 'Current', data: [5, 8, 6, 7] },
      { name: 'Prior', data: [4, 6, 5, 6] },
    ],
  });
  mount('layout-features', 'layout features', item);
} else if (mode === 'polar-dumbbell') {
  const item = fixture('dumbbell', {
    chart: {
      type: 'dumbbell',
      polar: true,
      polarInnerSize: '30%',
      polarInnerBackgroundColor: '#ffffff',
      polarGridLineMode: 'sector',
      width: 418,
      height: 330,
    },
    title: { text: 'Polar change by region', margin: 8 },
    xAxis: {
      categories: ['North', 'East', 'South', 'West'],
      labels: { position: 'inner', offset: 10 },
      title: { text: 'Region', position: 'center' },
    },
    yAxis: { title: { text: 'Score' } },
    series: [{
      name: 'Before / after',
      lowColor: '#22c55e',
      highColor: '#7c3aed',
      connectorColor: '#94a3b8',
      connectorWidth: 4,
      data: [
        ['North', 22, 58],
        ['East', 35, 76],
        ['South', 18, 64],
        ['West', 42, 82],
      ],
    }],
  });
  mount('polar-dumbbell', 'polar dumbbell', item);
} else if (mode === 'horizontal-waterfall') {
  const item = fixture('waterfall', {
    chart: { inverted: true },
    title: { text: 'horizontal waterfall' },
    legend: { enabled: false },
    xAxis: { categories: ['Opening', 'Sales', 'Costs', 'Closing'] },
    series: [{ name: 'Cash', dataLabels: { enabled: true }, data: [{ y: 100, isTotal: true }, { y: 40 }, { y: -60 }, { isSum: true }] }],
    annotations: [{ x: 'Costs', y: 80, text: 'Rent', dx: -50, dy: 30 }],
  });
  mount('horizontal-waterfall', 'horizontal waterfall', item);
} else if (mode === 'horizontal-range') {
  const item = fixture('arearange', {
    chart: { inverted: true },
    title: { text: 'horizontal range' },
    xAxis: { categories },
    series: [{ name: 'Range', data: rangeData }],
  });
  mount('horizontal-range', 'horizontal range', item);
} else if (mode === 'inverted-polar') {
  const item = fixture('column', {
    chart: {
      type: 'column',
      polar: true,
      inverted: true,
      polarInnerSize: '18%',
      polarInnerBackgroundColor: '#ffffff',
      width: 418,
      height: 330,
    },
    title: { text: 'Completion by tier', margin: 8 },
    xAxis: {
      categories: ['Inner', 'Middle', 'Outer'],
      title: { text: 'Tier' },
    },
    yAxis: {
      min: 0,
      max: 100,
      tickCount: 5,
      title: { text: 'Completion' },
    },
    series: [{
      name: 'Progress',
      data: [
        { x: 'Inner', y: 35, color: '#22c55e' },
        { x: 'Middle', y: 62, color: '#38bdf8' },
        { x: 'Outer', y: 84, color: '#7c3aed' },
      ],
    }],
  });
  mount('inverted-polar', 'inverted polar', item);
} else if (mode === 'canvas-data') {
  mount('canvas-data', 'canvas data', fixture('line', {
    title: { text: 'Temperature' },
    xAxis: { title: { text: 'Minute' } },
    tooltip: { valueSuffix: ' °C' },
    series: ['North', 'South'].map((name, k) => ({
      name,
      data: Array.from({ length: 2000 }, (_, i) => Math.round(20 + k * 4 + 8 * Math.sin(i / 150))),
    })),
  }));
} else {
  const item = fixtures.find((candidate) => candidate.type === requestedType);
  if (!item) throw new Error(`Unknown chart fixture: ${requestedType}`);
  mount(item.type, item.type, item);
}

status.textContent = 'ready';
document.body.dataset.ready = 'true';
