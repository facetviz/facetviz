// Keeps what the docs say about the source in step with it:
//
//  - each option's default, in the tables of docs/API.md and the comments of
//    docs/llms.txt, comes from the `@default` tag at its declaration
//    (test/documented-defaults.test.ts checks that the tags are true);
//  - the list of chart types in docs/llms.txt comes from `BuiltInChartType`,
//    and docs/API.md has to describe every one of them;
//  - the version the page without a build step loads, in docs/index.html, comes
//    from package.json.
//
//   npm run docs:generate   write the docs
//   npm run test:docs       fail when they are out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const check = process.argv.includes('--check');
const problems = [];

/** The type each table of docs/API.md with a "Default" column lists. */
const TABLES = {
  '## Metric cards': 'FacetCardOptions',
  '### `FacetTableOptions<Row>`': 'FacetTableOptions',
  '### Table sort indicator': 'FacetTableOptions.sortIndicator',
  '### Table pagination': 'FacetTablePaginationOptions',
  '## ChartOptions': 'ChartOptions',
  '### ChartOptions.chart': 'ChartOptions.chart',
  '### Title & subtitle': 'TitleOptions',
  '## AxisOptions': 'AxisOptions',
  '### Axis labels': 'AxisLabelOptions',
  '### Axis titles': 'AxisTitleOptions',
  '### PlotLineOptions': 'PlotLineOptions',
  '### PlotBandOptions': 'PlotBandOptions',
  '## SeriesOptions': 'SeriesOptions',
  '### Dumbbell options': 'DumbbellSeriesOptions',
  '### Gauge options': 'GaugeSeriesOptions',
  '#### GaugeMarkerOptions': 'GaugeSeriesOptions.markers.0',
  '### MarkerOptions': 'MarkerOptions',
  '### DataLabelOptions': 'DataLabelOptions',
  '### PieCenterLabelOptions': 'PieCenterLabelOptions',
  '### HoverStateOptions': 'HoverStateOptions',
  '## TooltipOptions': 'TooltipOptions',
  '### Locale': 'LocaleOptions',
  '## LegendOptions': 'LegendOptions',
  '## TrellisOptions': 'TrellisOptions',
  '### Interactivity options (`chart`)': 'ChartOptions.chart',
  '### Accessibility': 'AccessibilityOptions',
};

const { options, fileNames } = ts.parseJsonConfigFileContent(
  ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, root,
);
const program = ts.createProgram(fileNames, options);
const checker = program.getTypeChecker();

const types = new Map();
for (const file of program.getSourceFiles()) {
  if (file.isDeclarationFile) continue;
  for (const node of file.statements)
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) types.set(node.name.text, node);
}

/** The option at a path such as `ChartOptions.chart.type`. */
function property([name, ...path]) {
  if (!types.has(name)) return undefined;
  let type = checker.getTypeAtLocation(types.get(name));
  let symbol;
  for (const key of path) {
    const parts = type.isUnion() ? type.types : [type];
    symbol = parts.map((part) => checker.getPropertyOfType(part, key)).find(Boolean);
    // `0`: what an array holds.
    const item = symbol ? undefined : checker.getIndexTypeOfType(type, ts.IndexKind.Number);
    if (!symbol && !item) return undefined;
    type = checker.getNonNullableType(item ?? checker.getTypeOfSymbol(symbol));
  }
  return symbol;
}

/** What the `@default` tag says, or `undefined`. */
function defaultOf(symbol) {
  const tag = symbol.getJsDocTags(checker).find((t) => t.name === 'default');
  return tag && ts.displayPartsToString(tag.text).replace(/\s+/g, ' ').trim();
}

/** Whether a default is a value (`'top'`, `[16, 16]`), not words about one. */
function isValue(text) {
  const { statements } = ts.createSourceFile('', `(${text})`, ts.ScriptTarget.Latest);
  const literal = (node) =>
    ts.isStringLiteral(node) || ts.isNumericLiteral(node)
    || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)
    || (ts.isParenthesizedExpression(node) && literal(node.expression))
    || (ts.isPrefixUnaryExpression(node) && literal(node.operand))
    || (ts.isArrayLiteralExpression(node) && node.elements.every(literal))
    || (ts.isObjectLiteralExpression(node) && node.properties.length === 0);
  return statements.length === 1 && ts.isExpressionStatement(statements[0]) && literal(statements[0].expression);
}

/** Every built-in chart type with the comment behind it. */
function chartTypes() {
  const node = types.get('BuiltInChartType');
  const text = node.getSourceFile().text;
  return node.type.types.map((member) => ({
    name: member.literal.text,
    about: /^;?[ \t]*\/\/ *(.*)/.exec(text.slice(member.end))?.[1] ?? '',
  }));
}

function sync(path, change) {
  const file = join(root, path);
  const before = readFileSync(file, 'utf8');
  const after = change(before);
  if (after === before) return;
  if (!check) {
    writeFileSync(file, after);
    console.log(`[docs] wrote ${path}`);
    return;
  }
  const [was, is] = [before.split('\n'), after.split('\n')];
  const at = was.findIndex((line, i) => line !== is[i]);
  problems.push(`${path}:${at + 1} is out of date:\n  - ${was[at]}\n  + ${is[at]}`);
}

function apiTables(text) {
  let type;
  let column = -1;
  const seen = new Set();
  const lines = text.split('\n').map((line, i) => {
    if (/^#+ /.test(line)) type = TABLES[line.trim()];
    if (type && line.startsWith('|')) seen.add(type);
    if (!line.startsWith('|')) {
      column = -1;
      return line;
    }
    const cells = line.split(/(?<!\\)\|/);
    const names = cells.map((cell) => cell.trim());
    if (names.includes('Default')) {
      column = names.indexOf('Default');
      if (!type) problems.push(`docs/API.md:${i + 1}: add this table's type to TABLES in scripts/generate-docs.mjs`);
      return line;
    }
    const key = /^`(\w+)`/.exec(names[1])?.[1];
    if (!type || column < 0 || !key) return line;
    const symbol = property([...type.split('.'), key]);
    if (!symbol) {
      problems.push(`docs/API.md:${i + 1}: ${type} has no \`${key}\``);
      return line;
    }
    const value = defaultOf(symbol);
    const cell = value !== undefined ? (isValue(value) ? `\`${value}\`` : value.replace(/(?<!\\)\|/g, '\\|'))
      : symbol.flags & ts.SymbolFlags.Optional ? '–' : '**required**';
    if (names[column] === cell) return line;
    cells[column] = ` ${cell} `.padEnd(cells[column].length);
    return cells.join('|');
  });
  for (const name of new Set(Object.values(TABLES)))
    if (!seen.has(name)) problems.push(`docs/API.md: the table of ${name} is gone or its heading changed`);
  return lines.join('\n');
}

function apiChartTypes(text) {
  const section = text.slice(text.indexOf('\n## Chart types\n'));
  const listed = new Set();
  for (const line of section.slice(0, section.indexOf('\n\n**')).split('\n'))
    for (const [, name] of (line.split('|')[1] ?? '').matchAll(/`(\w+)`/g)) listed.add(name);
  const names = chartTypes().map((t) => t.name);
  for (const name of names) if (!listed.has(name)) problems.push(`docs/API.md: "Chart types" does not describe \`${name}\``);
  for (const name of listed) if (!names.includes(name)) problems.push(`docs/API.md: "Chart types" has \`${name}\`, which is not a chart type`);
  return text;
}

function llmsChartTypes(text) {
  const all = chartTypes();
  const width = Math.max(...all.map((t) => t.name.length));
  const list = all.map((t) => `${t.name.padEnd(width)}  ${t.about}`.trimEnd()).join('\n');
  const block = /(Supported `ChartType` values[^\n]*\n\n```txt\n)[\s\S]*?(\n```)/;
  if (!block.test(text)) problems.push('docs/llms.txt: the list of chart types is gone');
  return text.replace(block, (_, start, end) => start + list + end);
}

/** `key?: type; // default x`, inside `interface Name {` and its blocks. */
function llmsDefaults(text) {
  let path = [];
  return text.split('\n').map((line, i) => {
    const start = /^interface (\w+)/.exec(line);
    if (start) path = [start[1]];
    else if (line.startsWith('```') || line.startsWith('}')) path = [];
    if (!path.length) return line;
    const key = /^\s+(\w+)\??:/.exec(line)?.[1];
    const code = line.split('//')[0];
    const said = /^(.*\/\/ default )('[^']*'|"[^"]*"|[^\s;,]+)(.*)$/.exec(line);
    if (key && said) {
      const symbol = property([...path, key]);
      const value = symbol && defaultOf(symbol);
      if (value === undefined) problems.push(`docs/llms.txt:${i + 1}: ${[...path, key].join('.')} has no @default in the source`);
      else if (isValue(value)) line = said[1] + value + said[3];
    }
    const opens = (code.match(/\{/g) ?? []).length - (code.match(/\}/g) ?? []).length;
    if (!start && opens > 0) path.push(key);
    if (opens < 0) path.length = Math.max(1, path.length + opens);
    return line;
  }).join('\n');
}

/** The CDN address in the guide: this minor version, which takes its patches. */
function cdnVersion(text) {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const address = /(cdn\.jsdelivr\.net\/npm\/facetviz@)[\w.-]+(?=\/\+esm)/g;
  if (!address.test(text)) problems.push('docs/index.html: the page without a build step is gone');
  // `@1.0` does not find a pre-release: the guide stays on the last release.
  if (version.includes('-')) return text;
  const minor = version.split('.').slice(0, 2).join('.');
  return text
    .replace(address, (_, start) => start + minor)
    .replace(/<code>@\d+\.\d+<\/code>/g, `<code>@${minor}</code>`)
    .replace(/<code>@\d+\.\d+\.\d+<\/code>/g, `<code>@${minor}.0</code>`);
}

sync('docs/API.md', (text) => apiChartTypes(apiTables(text)));
sync('docs/llms.txt', (text) => llmsDefaults(llmsChartTypes(text)));
sync('docs/index.html', cdnVersion);

if (problems.length) {
  console.error(['[docs] The docs and the source disagree:', '', ...problems, '', 'Run `npm run docs:generate` and commit what it writes; what it cannot write, change by hand.'].join('\n'));
  process.exit(1);
}
console.log('[docs] the docs match the source');
