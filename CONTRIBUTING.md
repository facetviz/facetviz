# Contributing to FacetViz

Bug reports, ideas and pull requests are welcome. For a question or a bug,
[open an issue](https://github.com/facetviz/facetviz/issues/new/choose).

For anything larger than a small fix, open an issue before you write code, so
that we can agree on what to build. [ROADMAP.md](ROADMAP.md) says what is
planned, and what isn't for now.

## Setup

You need Node.js 24, the version CI uses.

```bash
git clone https://github.com/facetviz/facetviz.git
cd facetviz
npm ci
npx playwright install chromium webkit   # for the browser tests
npm run dev                              # the website, at http://localhost:5174/docs/index.html
```

The website draws its charts with `docs/lib/facetviz.js`, a build of the
library. Run `npm run build:site` to see your change there, and leave that file
out of your commit: it is built again when the website is published.

## Where things are

| Folder | What it has |
| --- | --- |
| `src/core` | The chart, axes, legend, tooltip, tables and cards |
| `src/core/layouts` | Polar, panes, small multiples and other layouts |
| `src/series` | One file for each family of chart types |
| `src/entries` | What `facetviz/series/…`, `facetviz/layouts/…` and others import |
| `docs` | The website and the API reference |
| `test` | Unit tests; browser tests are in `test/visual` and `test/performance` |

## Tests

| Command | What it checks |
| --- | --- |
| `npm test` | Unit tests |
| `npm run typecheck` | Types |
| `npm run test:api` | The public API against `api-report.txt` |
| `npm run test:docs` | That the docs' chart types and defaults match the source |
| `npm run test:bundle-size` | Bundle sizes against their limits |
| `npm run test:package` | That the packed package installs, imports and compiles |
| `npm run test:visual` | Screenshots, and the website on a phone |
| `npm run test:performance` | Render and update times |

Run the first four before you open a pull request. CI runs them all.

- **The API changed on purpose?** `npm run test:api -- --update` writes the
  report again. Its diff shows reviewers what changed.
- **New option or chart type?** Describe it in `docs/API.md`, give options a
  doc comment with their `@default`, and run `npm run docs:generate`.
- **Screenshots** are made on CI's Linux, as fonts differ between systems, so
  many fail on a Mac or Windows. If your change alters one, say so in the pull
  request, and a maintainer makes the new one.

## Adding a chart type

It needs a renderer in `src/series`, its entry in `src/entries/series`, a line
in `docs/API.md` and `docs/llms.txt`, an example in `docs/examples-data.js`, a
unit test, and a screenshot test in `test/visual`. The pull request for
[waffle charts](https://github.com/facetviz/facetviz/pull/83) has each of them.

## Pull requests

- One change in each, with `Closes #N` for the issue it finishes.
- A bug fix comes with a test that fails without it.
- Add a line to `CHANGELOG.md`, under **Unreleased**, when users will notice
  the change. Say what they have to do if it breaks their code or changes how
  an existing chart looks.
- FacetViz has no runtime dependencies, and stays that way.

By contributing, you agree that your work is under the project's
[MIT license](LICENSE.md).
