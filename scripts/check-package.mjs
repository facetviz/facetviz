// Packs the library as npm would publish it, installs it in an empty project
// and imports its public entry points.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'facetviz-package-'));
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });

try {
  run('npm', ['pack', '--pack-destination', dir], root);
  const tarball = readdirSync(dir).find((file) => file.endsWith('.tgz'));
  writeFileSync(join(dir, 'package.json'), '{ "private": true, "type": "module" }');
  run('npm', ['install', '--no-audit', '--no-fund', `./${tarball}`], dir);
  writeFileSync(
    join(dir, 'check.js'),
    `import * as full from 'facetviz';
import * as core from 'facetviz/core';
import 'facetviz/series/line';

for (const name of ['FacetViz', 'FacetTable', 'FacetCard'])
  if (typeof full[name] !== 'function') throw new Error('facetviz does not export ' + name);
if (!full.isSeriesTypeRegistered('pie')) throw new Error('facetviz does not register pie');
if (typeof core.FacetViz !== 'function') throw new Error('facetviz/core does not export FacetViz');
console.log('[package] the published entry points import');
`,
  );
  run('node', ['check.js'], dir);
  // The types as a TypeScript project meets them, its own chart type included.
  writeFileSync(
    join(dir, 'types.ts'),
    `import { BaseSeries, FacetViz, registerSeriesType } from 'facetviz';
import type { ChartType, FacetVizPointEvent } from 'facetviz';

declare module 'facetviz' {
  interface CustomChartTypes { threshold: true }
}

class ThresholdSeries extends BaseSeries {
  capabilities() { return { grouped: false, cartesian: true, stackable: false }; }
  render(): void {}
}
registerSeriesType('threshold', ThresholdSeries);

export const type: ChartType = 'threshold';
// @ts-expect-error a type nobody registered
export const typo: ChartType = 'treshold';

export function make(el: HTMLElement): () => void {
  const chart = new FacetViz(el, {
    chart: { type: 'threshold', events: { load: (loaded) => loaded.update({ title: { text: 'Loaded' } }) } },
    series: [{ type: 'threshold', data: [1] }, { type: 'line', data: [2] }],
  });
  // @ts-expect-error not an event
  chart.on('point:clicked', () => {});
  chart.on('drilldown', ({ id, series }) => console.log(id.length, series.data.length));
  return chart.on('point:click', (ev) => {
    const same: FacetVizPointEvent = ev;
    console.log(same.seriesName.length, ev.pointIndex.toFixed());
  });
}
`,
  );
  run(
    'node',
    [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--target', 'es2022', '--module', 'nodenext', '--lib', 'es2022,dom', 'types.ts'],
    dir,
  );
  console.log('[package] the published types compile');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
