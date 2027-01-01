import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

async function bundle(name, contents) {
  const result = await build({
    stdin: { contents, resolveDir: root, sourcefile: `${name}.ts`, loader: 'ts' },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    treeShaking: true,
    minify: true,
    metafile: true,
    write: false,
  });
  const bytes = result.outputFiles[0].contents;
  return {
    name,
    rawBytes: bytes.byteLength,
    gzipBytes: gzipSync(bytes, { level: 9 }).byteLength,
    // Those with code left in the bundle.
    inputs: Object.entries(Object.values(result.metafile.outputs)[0].inputs)
      .filter(([, input]) => input.bytesInOutput > 0).map(([name]) => name),
  };
}

const core = await bundle('core-only', `
  import { FacetViz } from './src/core.ts';
  globalThis.FacetViz = FacetViz;
`);
const line = await bundle('line-only', `
  import { FacetViz } from './src/core.ts';
  import './src/entries/series/line.ts';
  globalThis.FacetViz = FacetViz;
`);
const full = await bundle('full', `
  import { FacetViz } from './src/index.ts';
  globalThis.FacetViz = FacetViz;
`);

const hasInput = (entry, suffix) =>
  entry.inputs.some((input) => input.endsWith(suffix));
// What only some charts use stays out until it is imported.
const optional = [
  'src/core/validation.ts',
  'src/core/data-table.ts',
  'src/core/canvas-headers.ts',
  ...['polar', 'small-multiples', 'panes', 'nested', 'butterfly', 'radar', 'marimekko'].map((f) => `src/core/layouts/${f}.ts`),
];
for (const part of optional) {
  if (hasInput(line, part)) throw new Error(`Line-only bundle unexpectedly contains ${part}.`);
  if (!hasInput(full, part)) throw new Error(`Full bundle is missing ${part}.`);
}
// The core every chart carries: 47.6 KB when its layouts and validation
// became optional, from 68.4. What is left is zoom, large data, annotations
// and axes, which most charts count on. Raise it only with a reason in the
// commit message.
const CORE_BUDGET = 48_500;
if (core.gzipBytes > CORE_BUDGET)
  throw new Error(`The core is ${core.gzipBytes} bytes gzip; its budget is ${CORE_BUDGET}.`);
const forbidden = [
  'src/series/column.ts',
  'src/series/pie.ts',
  'src/series/sankey.ts',
  'src/series/heatmap.ts',
];

if (hasInput(core, 'src/series/line.ts'))
  throw new Error('Core-only bundle unexpectedly contains the line renderer.');
if (!hasInput(line, 'src/series/line.ts'))
  throw new Error('Line-only bundle is missing the line renderer.');
for (const renderer of forbidden) {
  if (hasInput(line, renderer))
    throw new Error(`Line-only bundle unexpectedly contains ${renderer}.`);
  if (!hasInput(full, renderer))
    throw new Error(`Full bundle is missing ${renderer}.`);
}
if (line.gzipBytes >= full.gzipBytes * 0.8)
  throw new Error(
    `Line-only gzip bundle (${line.gzipBytes}) must be at least 20% smaller than full (${full.gzipBytes}).`,
  );

const report = [core, line, full].map(({ inputs, ...metrics }) => ({
  ...metrics,
  inputModules: inputs.length,
}));
console.log(`[modular-bundles] ${JSON.stringify(report)}`);
