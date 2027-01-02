# Changelog

Newest first. Every release lists **Breaking** changes (code that compiled or
charts that drew one way now don't) and **Behaviour** changes (same code,
different picture) before anything else.

## Versioning

From 1.0:

- A **major** bump (1.x → 2.0) may carry breaking changes; each is listed here
  with what to do.
- A **minor** bump (1.0 → 1.1) adds options and chart types. Code keeps
  working. If it changes how an unchanged chart looks, that is listed here.
- A **patch** bump (1.0.0 → 1.0.1) fixes bugs, and changes how an unchanged
  chart looks only where that was the bug.

What `facetviz/extend` exports is experimental, and may change in a minor
release.

Before 1.0, a minor bump (0.5 → 0.6) could carry breaking changes too. Pin
`~0.6.0` to stay on 0.6.

## 1.0.0-rc.3 — 2027-01-02

The third release candidate. No breaking change.

### Fixed

- Many small charts on a large page, such as a table with a chart in each row,
  are drawn faster: about four times in a test on an app's page, in WebKit on
  Linux. Each chart added a `<style>` element for its focus ring, and each one
  made the browser work out the whole page's styles again. The rules are now in
  the page once for all charts, from the first time one gets the focus (#140).

## 1.0.0-rc.2 — 2027-01-01

The second release candidate. No breaking change. The [migration
guide](https://github.com/facetviz/facetviz/blob/main/docs/MIGRATION.md) now
also says which old names TypeScript misses (#133), and which imports
`facetviz/core` needs (#137).

### Fixed

- **Validation says what to do in the console too** (#134), and in the error it
  throws: `Use chart.autoCompact.` Only `validateChartOptions()` and `onIssue`
  gave this before.

## 1.0.0-rc.1 — 2027-01-01

The first release candidate of 1.0. Try it with `npm install facetviz@next`, and
[report](https://github.com/facetviz/facetviz/issues) what breaks. 1.0 follows
once a candidate has gone four weeks without a breaking change.

### Breaking

- **The names deprecated in 0.4 are gone** (#31): options, events and types. An
  old option name is now ignored. The [migration
  guide](https://github.com/facetviz/facetviz/blob/main/docs/MIGRATION.md)
  lists each with its new name. Upgrade to 0.6 first: there the old names work,
  and the console names each one you use.
- **The building blocks of chart types come only from `facetviz/extend`** (#31):
  `BaseSeries`, `Renderer`, the scales and their types.

### Added

- **`validation: true` warns of every old name left** (#31), with what to use
  instead (`option.removed`).

## 0.6.1 — 2027-01-01

### Fixed

Both fixes change how these two charts look.

- **A histogram's axis covers its outer bars** (#59). It ended at the middle
  of the last bar or a little after, so the bar could pass the end of the
  axis. Such an axis now goes on to the next round number; set `xAxis.max` to
  end it sooner.
- **A gantt chart's ticks are on whole days** (#59), or months, hours or round
  numbers. They were at five equal parts of the plan, so "Jan 09" could stand
  at the evening of that day.

## 0.6.0 — 2027-01-01

### Breaking

- **The names deprecated in 0.4 are gone** (#31): `canvas`, `chart.colors`,
  `chart.responsive`, `visible` on axes, headers and field labels,
  `range.start` / `end` / `includeZero` and `range.mode: 'fixed'`, the
  `canvas…` events and the `Canvas…` types. They are now ignored. The
  [migration guide](docs/MIGRATION.md) has each new name, and
  `validation: true` warns of old ones.
- **`BaseSeries`, `Renderer` and the scales come only from `facetviz/extend`**
  (#31), with the types that go with them.

### Added

- **The data of a chart drawn on canvas, as a table** (#32). A button after the
  chart, seen while it has the keyboard focus, opens it over the chart.
  `accessibility.dataTable: true` offers it on every chart, `false` on none.
  With `facetviz/core`, import `facetviz/data-table`. `locale.words` has six
  new words for it.

### Fixed

- **Tab goes straight to a chart's first point** (#92). Chrome and Edge also
  stopped on the chart as a whole, where no key did anything.
- **Screen readers hear a point's tooltip** (#32). With the point focused, it
  is read after the point's label where it says more: a unit, a `formatter`'s
  text, or the other series of a shared tooltip. An invisible tooltip can no
  longer be read on its own.
- **The keyboard focus stays in a table** (#91) when it is sorted, filtered or
  updated, or its page is turned. It went back to the top of the page.

## 0.5.0 — 2027-01-01

### Breaking

Only for bundles made from `facetviz/core`; `facetviz` and
`facetviz/series/all` still have everything.

- **Layouts and validation load only when imported** (#26), which takes the
  core from 68 to 48 KB gzip. Import what your charts use, or the chart
  throws an error that names the import: `facetviz/layouts/polar`
  (`chart.polar`), `/small-multiples` (`trellis`), `/panes` (`pane`),
  `/nested` (`xAxis.dimensions`), or `/all`; and `facetviz/validation` (the
  `validation` option). `validateChartOptions` needs no such import.

### Behaviour

- **Charts don't animate for readers who ask for less motion** (#27), like
  cards: no entry animation, and hover changes at once.
- **A change to a chart doesn't replay its entry animation** (#22): not
  `addPoint` / `appendData`, and not `update` unless it gives `series` or a
  new `chart.type`. The tooltip, hover highlight and keyboard focus stay on
  their mark when the chart is drawn again.
- **Marks are the same elements from one draw to the next** (#22). Code that
  adds listeners or attributes to them itself after each `render` now adds to
  the same ones: use `chart.on("point:click", …)` and the options instead.

### Added

- **Path and polygon charts** (#28): `path` joins its points in the order given
  (a connected scatter plot), and `polygon` draws them as a filled shape, with
  holes.
- **Bump charts** (#29): `bump` ranks the visible series at each x and draws
  each one's place over time. `locale.words` has a new word, `rank`, and value
  axes a new option, `roundEnds: false`, to end at the data.
- **Waffle charts** (#30): `waffle` draws shares of a whole as a grid of
  squares.

### Fixed

- A `null` among points with a number for their x no longer stretches the
  x axis to where it stands in the data.

### Faster

- **An update redraws only what it changes** (#22). Marks stay in the page,
  and only the attributes that differ are written: with 1,200 columns, a new
  title or an added point takes about a tenth of the time it did.
- **Text is measured once, not on every render** (#24). It is measured again
  when a font loads or the chart inherits another one.
- **A chart listens once for all its points** (#23), where each mark had 14
  listeners of its own. Custom series: call the new `ctx.bindPoint(el, point)`
  in place of `registerHover` and your own click and mouse listeners. Those
  still work.

## 0.4.0 — 2027-01-01

Upgrading from 0.2 or 0.3? The
[migration guide](https://github.com/facetviz/facetviz/blob/main/docs/MIGRATION.md) has every
old name with its replacement.

### Breaking

Types only; nothing changes when the code runs.

- **`chart.on()` accepts only the events there are**, and gives each listener
  its payload's type (#14). A listener typed `(ev: unknown) => …` still
  compiles; an event name held in a `string` variable needs the type
  `keyof ChartEventMap`.
- **A chart's internals are private** (#16): `chart.series` and
  `chart.events`. Read what is shown from `chart.legendItems`, and subscribe
  with `chart.on()`. `chart.options` is read-only: change it with `update()`.
- **`chart.events.load` and `render` get a `FacetViz`**, no longer `unknown`.

### Renamed

The old names work until 1.0. Each one still in use warns once on the console.

- **Options that did the same thing are merged** (#12):

  | Old | New |
  | --- | --- |
  | `xAxis.visible`, `yAxis.visible` | `xAxis.enabled`, `yAxis.enabled` |
  | `layout.headers[…].visible` | `layout.headers[…].enabled` |
  | `layout.fieldLabels.columns.visible`, `.rows.visible` | `layout.fieldLabels.columns.enabled`, `.rows.enabled` |
  | `chart.colors` | `colors` |
  | axis `range: { mode: 'fixed', start, end }` | axis `min`, `max` |
  | axis `range.includeZero` | axis `startOnZero` |

  `series.visible` keeps its name: it is a state the legend changes.

- **Names that meant two things now mean one** (#13). "Canvas" was both the
  layout of panes and the surface large charts are drawn on, and
  `chart.responsive` had nothing to do with the `responsive` rules:

  | Old | New |
  | --- | --- |
  | `canvas` | `layout` |
  | `chart.responsive` | `chart.autoCompact` |
  | `chart.events.canvasClick`, `canvasDoubleClick`, `canvasContextMenu`, `canvasResize` | `partClick`, `partDoubleClick`, `partContextMenu`, `partResize` |
  | `chart.events.canvasNaturalSize` | `layoutNaturalSize` |
  | types `CanvasOptions`, `CanvasHeaderOptions`, `CanvasDividerOptions`, `CanvasBandOptions`, `CanvasFieldLabelOptions` | the same, starting `Layout…` |
  | types `CanvasObjectEvent`, `CanvasResizeEvent`, `CanvasObjectKind` | `PartEvent`, `PartResizeEvent`, `PartKind` |

`chart.options` reads back under the new names, whichever you gave.

### Added

- **An option can be cleared** (#15): `chart.update({ yAxis: { max: null } })`
  puts it back to its default. `null` works at any depth, for a card's
  `update()` too, and `undefined` still leaves an option as it is.
- **`setSize()` can be undone** (#15): with nothing given, the chart follows
  its container again. `setSize(null, 300)` hands back only the width.
- **Your own chart types compile** (#14): add them to `CustomChartTypes`, and
  `type: 'threshold'` is accepted.
- **Every type an option uses is exported**, among them `AnimationOptions`,
  `ZoomOptions`, `BoostOptions`, `DrilldownOptions`, `ColumnOptions`,
  `HeatmapSeriesOptions` and `RadialBarSeriesOptions`.
- **`facetviz/extend`, for writing your own chart types** (#16): `BaseSeries`,
  `Renderer`, the scales and the types they need. It is experimental, and may
  change in any minor release. Importing these from `facetviz` still works until
  1.0, but is marked deprecated in your editor; there is no console warning.
- **`locale`, for charts, tables and cards** (#17). `locale: 'de-DE'` writes
  month and day names and number separators the German way; `words` sets
  the library's own words, such as "Reset zoom", "Back" and "Rows per page",
  screen reader text included. Without it, everything reads as before.
- **Docs that match the source** (#19). `docs/llms.txt` lists every chart type
  (`treemap`, `map`, `decomp` and `tick` were missing), and the defaults in
  the API reference come from the source, where editors show them too. Among
  those that were wrong: a dumbbell's connector is 7px wide, not 3, and a y
  axis has no line unless you give it a width.

## 0.3.0 — 2027-01-01

### Behaviour

- **Drill-down, zoom and hidden items kept stale state after an update** (#9).
  Replacing the data leaves the drill-down, so Back no longer stays behind;
  a resize, new title or appended point no longer jumps out of it. Reset zoom
  shows only after a zoom and gives back your own `min` and `max`. Hidden
  slices and series are remembered by name, not place, across `setData`.
- **A chart given no `yAxis` option draws no y axis line or tick marks**, as
  one given `yAxis: {}` has since 0.1.108. To bring them back, set
  `yAxis: { lineWidth: 1, ticks: true }`.
- **Error bars stood beside their column instead of on it** (#47), and took
  room from the columns. As many error bars as columns pair up in order;
  otherwise each belongs to the column series before it.

### Fixed

- **Horizontal charts (`chart.inverted`) of six types were wrong** (#5): a
  waterfall threw, and candlestick, histogram, bubble, range and slope charts
  drew at the wrong places. All draw lying down now.
- **Annotations on a horizontal chart missed their bar** (#5). `x` is the
  category and `y` the value there too, and `yAxis: 1` reads on the second
  value axis. If you swapped `x` and `y` to get round this, swap them back.
- **A radar chart's series were drawn far outside the chart** when their
  values were above 1. The outer ring is now the largest value.
- **Some bad data threw instead of drawing what it could** (#6). A sankey link
  that closes a loop is left out with a console warning (validation reports
  `sankey.cycle` as a warning, no longer an error); an invalid date counts as
  blank in a pivot; a chart with no `series`, or a series with no `data`, is
  empty.
- **A butterfly chart's side names were drawn over its tick labels.** They
  have a line of their own below them.
- **Number formats broke on a prefix with an s, f, e or d in it, and showed
  `-0`** (#8). `'Rs ,.0f'` gives `Rs 1,234`, was `R1.2k ,.0f`; a value that
  rounds to zero has no sign.
- **A side axis's title touched its tick labels on a small chart.** The gap
  between them still shrinks with the chart, but no further than 6px.
- **Stacked columns on two y axes covered each other** (#10). Each axis's
  stack has its own place in the category, side by side.
- **Date-only strings showed the day before, west of UTC** (#7):
  `formatDate('2024-01-01', '%Y-%m-%d')` gave `2023-12-31` in New York, and a
  calendar chart put the day in the wrong cell. A string with no time now keeps
  its own day in every time zone. Timestamps, `Date` objects and strings with a
  time are read as before.
- **Legend items couldn't be used from the keyboard** (#11). Each takes focus,
  Enter and Space toggle it, and screen readers hear a button that is pressed
  while its series is shown. `accessibility.keyboardNavigation: false` leaves
  them out of the Tab order.

### Project

- **The licence is now MIT** (was the Prosperity Public License 3.0.0): free
  to use, change and share, in commercial projects too. `package.json` says
  `"license": "MIT"`.

## 0.2.3 — 2026-11-10

### Fixed

- **Measure rows in small multiples drew the value axis title over their
  names.** With series in panes laid in rows and the panels split by a field,
  each row's measure name is its value axis title: the axis's own title is no
  longer drawn rotated in every row on top of it, nor room kept for it. A bar
  chart's category title moves past the names.

## 0.2.2 — 2026-11-10

### Added

- **`xAxis.labels.shrinkToFit`**: horizontal category labels too wide for
  their slot are drawn smaller, down to a floor (`true`: 9 px, or a number),
  before they're tilted, cut short or thinned; a `maxWidth` narrower than
  the slot counts as the slot. The set size stays the largest. Off by default.

## 0.2.1 — 2026-11-10

### Added

- **`chart.hoverTogether`**: hovering a mark highlights every series' mark at
  the same x too (a column and the dot over it), and both go back together.
  Cartesian series only; off by default, so unchanged charts hover as before.

## 0.2.0 — 2026-11-09

### Breaking

- **Series and points take only the options they know.** `SeriesOptions` and
  `PointOptions` no longer allow any key, so a misspelt option
  (`dataLabel`, `colour`) is a type error instead of being silently ignored,
  and your own typed rows can be passed as data. Put your own data in the new
  `custom` field: `{ y: 5, custom: { region: 'North' } }`, read back as
  `point.custom.region` in formatters and events and as
  `{point.custom.region}` in format strings. At run time, fields written on
  the point itself still work for JavaScript callers, and options that name a
  field (an axis's `dimension` / `dimensions`, a pie's `dimensions`) look in
  `custom` first, then on the point.
  Point fields the library already read without a type now have one:
  `colorIndex` (sunburst), `blank` / `last` (treemap), `columnShare`,
  `outlierCount` (boxplot), `more` (decomposition tree), `x0` / `x1`
  (histogram bins).

### Behaviour

- **NaN, Infinity and -Infinity are gaps**, as `null` is: lines break there,
  stacks, pie and funnel totals leave them out, and a histogram skips them
  (it used to throw). Before, one such value could blank a whole pie or stop
  a line from drawing.
- **A heatmap cell without a value is empty**: it has no label and takes no
  part in the colour range. Before, one missing value turned every cell
  black.

### Fixed

- Canvas click, double-click and right-click handlers (`chart.events.canvas*`)
  fired once per render the chart had had; they fire once.
- Charts of more than ~100k values (histogram, heatmap, calendar, gantt,
  table cell charts) no longer fail with "Maximum call stack size exceeded".
- Several charts on one page: a chart's hovers, drags and key presses draw in
  its own theme and font size, not those of the chart rendered last; each
  chart's keyboard focus ring keeps its own colour.

### Project

- The licence is the Prosperity Public License 3.0.0 (free for noncommercial
  use, 30-day commercial trial); the README said MIT by mistake.
- CI runs the type check and unit tests on every push and pull request;
  bundle size has its own job, so the performance tests run whatever it says.

## Earlier behaviour changes (0.1.x)

These shipped as patch releases before this changelog; listed so upgrades
from 0.1.x know what to look for.

- **0.1.108** — a y axis has no axis line and no tick marks unless asked for
  (`yAxis.lineWidth`, `ticks: true`, or `minorTicks`, which brings the major
  ones too). Polar charts keep both.
- **0.1.81** — a pie's series `total` leaves the rest of the turn empty, and
  percentages are of that total.
- **0.1.75** — pies leave negative values out of the total, so shares add up
  to 100%.
