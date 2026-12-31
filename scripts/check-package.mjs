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
} finally {
  rmSync(dir, { recursive: true, force: true });
}
