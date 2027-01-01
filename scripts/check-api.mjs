// Compares the public API, as the package's types declare it, with the
// committed report, so that no exported name or type changes unnoticed.
//
//   npm run test:api              compare
//   npm run test:api -- --update  write the report, after an intended change
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { basename, join } from 'node:path';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const reportPath = join(root, 'api-report.txt');

const entries = {
  facetviz: 'src/index.ts',
  'facetviz/core': 'src/core.ts',
  'facetviz/extend': 'src/extend.ts',
  'facetviz/validation': 'src/entries/validation.ts',
  ...Object.fromEntries(
    readdirSync(join(root, 'src/entries/series')).filter((f) => f.endsWith('.ts')).sort()
      .map((f) => [`facetviz/series/${basename(f, '.ts')}`, `src/entries/series/${f}`]),
  ),
};

const { options } = ts.parseJsonConfigFileContent(
  ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, root,
);

/** The library's declaration files, without comments, in memory. */
function declarations() {
  const files = new Map();
  const program = ts.createProgram(Object.values(entries).map((f) => join(root, f)), {
    ...options, noEmit: false, emitDeclarationOnly: true, declarationMap: false, removeComments: true,
  });
  program.emit(undefined, (name, text) => files.set(name, text), undefined, true);
  return files;
}

const files = declarations();
const host = ts.createCompilerHost(options);
const { fileExists, readFile, getSourceFile } = host;
host.fileExists = (name) => files.has(name) || fileExists(name);
// Not on disk, unless the package happens to have been built.
host.directoryExists = undefined;
host.readFile = (name) => files.get(name) ?? readFile(name);
host.getSourceFile = (name, version, ...rest) =>
  files.has(name) ? ts.createSourceFile(name, files.get(name), version, true) : getSourceFile(name, version, ...rest);
const out = (entry) => join(options.outDir, entry.replace(/^src\//, '').replace(/\.ts$/, '.d.ts'));
const program = ts.createProgram(Object.values(entries).map(out), options, host);
const checker = program.getTypeChecker();
const printer = ts.createPrinter({ removeComments: true });
const target = (symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
const ours = (symbol) => symbol.declarations?.some((d) => files.has(d.getSourceFile().fileName));

/** A declaration without its private members, whose names are nobody's business. */
function print(declaration) {
  const node = ts.isVariableDeclaration(declaration) ? declaration.parent.parent : declaration;
  const shown = ts.isClassDeclaration(node)
    ? ts.factory.updateClassDeclaration(node, node.modifiers, node.name, node.typeParameters, node.heritageClauses,
      node.members.filter((m) => !ts.canHaveModifiers(m) || !m.modifiers?.some((x) => x.kind === ts.SyntaxKind.PrivateKeyword)))
    : node;
  return printer.printNode(ts.EmitHint.Unspecified, shown, node.getSourceFile()).replace(/^(export )?(declare )?/, '');
}

/** The library's types a declaration mentions that its entry point doesn't export. */
function mentions(symbol, found) {
  const visit = (node) => {
    if (ts.canHaveModifiers(node) && node.modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword)) return;
    const name = ts.isTypeReferenceNode(node) ? node.typeName
      : ts.isExpressionWithTypeArguments(node) ? node.expression
        : ts.isTypeQueryNode(node) ? node.exprName : undefined;
    const used = name && checker.getSymbolAtLocation(name);
    if (used) {
      const type = target(used);
      if (ours(type) && !(type.flags & ts.SymbolFlags.TypeParameter) && !found.has(type)) {
        found.add(type);
        mentions(type, found);
      }
    }
    ts.forEachChild(node, visit);
  };
  symbol.declarations?.forEach(visit);
}

const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const lines = [
  "The public API of the package: every exported name and its type.",
  'Written by `npm run test:api -- --update`; CI fails when it is out of date.',
];
const printed = new Set();
const reachable = new Set();
for (const [name, entry] of Object.entries(entries)) {
  const module = checker.getSymbolAtLocation(program.getSourceFile(out(entry)));
  const exported = checker.getExportsOfModule(module).sort((a, b) => byName(a.name, b.name));
  lines.push('', `======== ${name} ========`);
  const before = [];
  for (const symbol of exported) {
    const type = target(symbol);
    mentions(type, reachable);
    const alias = type.name === symbol.name ? '' : ` (is ${type.name})`;
    if (printed.has(type)) {
      before.push(symbol.name + alias);
      continue;
    }
    printed.add(type);
    lines.push('', ...(alias ? [`// ${symbol.name}${alias}`] : []), ...type.declarations.map(print));
  }
  if (before.length) lines.push('', `Also, as above: ${before.join(', ')}`);
}
const hidden = [...reachable].filter((s) => !printed.has(s)).sort((a, b) => byName(a.name, b.name));
lines.push('', '======== Used by the types above, but not exported ========');
for (const symbol of hidden) lines.push('', ...symbol.declarations.map(print));
const report = `${lines.join('\n')}\n`;

if (process.argv.includes('--update')) {
  writeFileSync(reportPath, report);
  console.log('[api] wrote api-report.txt');
} else {
  const committed = existsSync(reportPath) ? readFileSync(reportPath, 'utf8').replace(/\r\n/g, '\n') : '';
  if (committed !== report) {
    const dir = mkdtempSync(join(tmpdir(), 'facetviz-api-'));
    writeFileSync(join(dir, 'committed'), committed);
    writeFileSync(join(dir, 'now'), report);
    const diff = spawnSync('git', ['diff', '--no-index', '--unified=2', 'committed', 'now'], { cwd: dir, encoding: 'utf8' });
    rmSync(dir, { recursive: true });
    const changes = diff.stdout.split('\n').slice(4);
    console.error([
      '[api] The public API is not what api-report.txt says:', '',
      ...changes.slice(0, 80), ...(changes.length > 80 ? [`… and ${changes.length - 80} more lines`] : []), '',
      'If you meant to change it, run `npm run test:api -- --update`, commit the',
      'report, and say in CHANGELOG.md what users have to do.',
    ].join('\n'));
    process.exit(1);
  }
  console.log('[api] the public API matches api-report.txt');
}
