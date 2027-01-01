# FacetViz

FacetViz is a modular, dependency-free TypeScript and SVG visualization library
with a declarative configuration API.

**[Documentation](https://facetviz.github.io/facetviz/)** ·
**[Feature guide](https://facetviz.github.io/facetviz/features.html)** ·
**[Examples](https://facetviz.github.io/facetviz/examples.html)** ·
**[Playground](https://facetviz.github.io/facetviz/playground.html)**

Visit the documentation website for supported charts, configuration options,
themes, examples, and guides.

## Installation

```bash
npm install facetviz
```

## Quick start

```ts
import { FacetViz } from 'facetviz';

new FacetViz('#chart', {
  chart: { type: 'column' },
  title: { text: 'Fruit consumption' },
  xAxis: { categories: ['Apples', 'Pears', 'Bananas'] },
  series: [
    { name: 'Jane', data: [1, 5, 3] },
    { name: 'John', data: [4, 2, 6] },
  ],
});
```

![FacetViz quick-start column chart showing fruit consumption](docs/assets/quick-start.svg)


### Metric cards

`FacetCard` renders a dashboard measure with optional change analysis and any
FacetViz chart. When `previousValue` is supplied, the difference and percentage
change are derived automatically.

```ts
import { FacetCard } from 'facetviz';

new FacetCard('#revenue-card', {
  title: { text: 'Revenue', subtitle: 'Current month' },
  value: 1284000,
  format: '$,.1s',
  comparison: {
    previousValue: 1150000,
    display: 'both',
    label: 'vs last month',
  },
  chart: {
    chart: { type: 'sparkline' },
    series: [{ data: [82, 91, 88, 105, 116, 128] }],
  },
});
```

Use `favorableDirection: 'decrease'` for measures such as response time or
defect count. Set `layout: 'horizontal'` to place the chart beside the measure.
First-class analytical blocks include `progress`, `breakdown`, split
`comparison`, radial `goal`, `status`, `range`, `forecast`, min/max `context`,
and operational `summary` rows.


## Development

```bash
npm install
npm run build
npm test
npm run dev
```

`npm run dev` serves the website at <http://localhost:5174/docs/index.html>.
Add `-- --open /docs/index.html` to open it in your browser.

[CONTRIBUTING.md](CONTRIBUTING.md) has the setup, the tests and how to send a
change.

### Releasing

1. In a pull request, set the version with `npm version <version> --no-git-tag-version`,
   run `npm run docs:generate` to put it in the website's guide, and rename
   "Unreleased" in [CHANGELOG.md](CHANGELOG.md) to that version and date.
2. After it is merged, tag that commit on `main` and push the tag, for example
   `git tag v0.3.0 && git push origin v0.3.0`.

The tag runs the tests, publishes to npm and creates the GitHub release. A
version such as `1.0.0-rc.1` is published under npm's `next` tag.

`npm publish` in this folder is refused, so that every version on npm has a tag.

## License

FacetViz is under the [MIT License](LICENSE.md): free to use, change and
share, in commercial projects too, as long as the copyright and licence notice
stay with it.

See [CHANGELOG.md](CHANGELOG.md) for what changed in each version, and the
[migration guide](docs/MIGRATION.md) for coming from 0.2.
