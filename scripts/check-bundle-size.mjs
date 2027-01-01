import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const bundle = readFileSync(new URL('../docs/lib/facetviz.js', import.meta.url));
const metrics = {
  rawBytes: bundle.byteLength,
  gzipBytes: gzipSync(bundle, { level: 9 }).byteLength,
};
// Re-baselined 2026-11-09 at v0.2.0 (373,419 B raw / 115,759 B gzip) with
// ~4% headroom: the old budget had been exceeded since mid-October without
// anyone noticing, because a failure here also stopped the performance
// tests. Shrinking the core bundle is tracked separately; raise this only
// with a reason in the commit message.
// 0.5: 122,764 B gzip, with four chart types (path, polygon, bump, waffle),
// what keeps marks between draws, and what lets the core leave out its
// layouts (the core's own budget is in check-modular-bundles.mjs).
// 1.0: 125,009 B gzip, with what readers of a screen reader need: tooltips read
// out, and canvas charts' data as a table.
const budgets = { rawBytes: 395_000, gzipBytes: 126_500 };

console.log(`[bundle-size] ${JSON.stringify({ ...metrics, budgets })}`);

for (const key of Object.keys(budgets)) {
  if (metrics[key] > budgets[key]) {
    throw new Error(
      `FacetViz bundle ${key} is ${metrics[key]} bytes; budget is ${budgets[key]} bytes`,
    );
  }
}
