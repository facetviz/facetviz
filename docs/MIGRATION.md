# Migrating from 0.2 to 1.0

Options renamed in 0.4 have only their new names in 1.0: an old name is
ignored. 0.3 changed how a few charts look.

1. **On 0.2 to 0.3, go to 0.6 first.** There the old names still work, and the
   console names each one you use:

   ```
   FacetViz: `chart.responsive` is now `chart.autoCompact`. The old name works until 1.0.
   ```

   [Rename](#renamed-options) those. Coming from 0.2, also look at the charts
   listed under [What looks different](#what-looks-different), and undo any
   workaround listed there.
2. Upgrade to 1.0, and fix what TypeScript reports: old names, and
   [these](#what-no-longer-compiles).
3. **If you import from `facetviz/core`**, add the
   [imports your charts need](#imports-for-facetvizcore) since 0.5.
4. Set `validation: true` on your charts for a while, **also with TypeScript**.
   The console then names every old name left, and the new one
   (`option.removed`). With `facetviz/core`, also import
   `facetviz/validation`. For the chart of a card or of a table cell, set it in
   that chart's own options.

### What TypeScript misses

TypeScript finds an old name only where it is written straight into options
that have a type. It says nothing in these cases, and the chart looks different:

```ts
// A cast
const options = { chart: { responsive: false }, series } as ChartOptions;

// A helper, or an object made earlier
const hidden = () => ({ visible: false });
const options: ChartOptions = { yAxis: hidden(), series };

// A spread
const shared = { visible: false };
const options: ChartOptions = { yAxis: { ...shared, min: 0 }, series };
```

Write `satisfies ChartOptions` instead of the cast, and give a helper a return
type such as `AxisOptions`: then TypeScript finds those too.

## Imports for `facetviz/core`

Since 0.5, the core draws these only with an import of their own. `facetviz` and
`facetviz/series/all` still have everything.

| Used in the options | Import |
| --- | --- |
| `chart.polar` | `facetviz/layouts/polar` |
| `trellis` | `facetviz/layouts/small-multiples` |
| `pane` | `facetviz/layouts/panes` |
| `xAxis.dimensions` | `facetviz/layouts/nested` |
| `validation` | `facetviz/validation` |

```ts
import { FacetViz } from "facetviz/core";
import "facetviz/series/line";
import "facetviz/layouts/polar"; // or "facetviz/layouts/all" for all four
```

**TypeScript doesn't report a missing import.** The chart stays empty and throws
an error that names the import, but only when it is drawn. So open a chart of
each kind you use, or search your code for the options above.

## Renamed options

The value stays the same unless the table says otherwise.

### Axes

These hold for `xAxis`, `yAxis`, `panes[].yAxis` and `layout.axes[]`.

| Old | New |
| --- | --- |
| `visible` | `enabled` |
| `range: { mode: 'fixed', start: 0, end: 100 }` | `min: 0, max: 100` |
| `range: { start: 'auto' }`, `range: { end: 'auto' }` | leave `min` or `max` out |
| `range: { includeZero: true }` | `startOnZero: true` |

`range.mode` keeps `'auto'`, `'uniform'` and `'independent'`, for how a
repeated axis shares its range.

### Chart

| Old | New |
| --- | --- |
| `chart.colors` | `colors`, at the root |
| `chart.responsive` | `chart.autoCompact` |

The root `responsive` (rules by chart size) keeps its name.

### Layout

| Old | New |
| --- | --- |
| `canvas` | `layout` |
| `canvas.headers[].visible` | `layout.headers[].enabled` |
| `canvas.fieldLabels.columns.visible`, `canvas.fieldLabels.rows.visible` | `layout.fieldLabels.columns.enabled`, `layout.fieldLabels.rows.enabled` |

### Events, in `chart.events` and `chart.on()`

| Old | New |
| --- | --- |
| `canvasClick` | `partClick` |
| `canvasDoubleClick` | `partDoubleClick` |
| `canvasContextMenu` | `partContextMenu` |
| `canvasResize` | `partResize` |
| `canvasNaturalSize` | `layoutNaturalSize` |

### Types

| Old | New |
| --- | --- |
| `CanvasOptions` | `LayoutOptions` |
| `CanvasHeaderOptions` | `LayoutHeaderOptions` |
| `CanvasDividerOptions` | `LayoutDividerOptions` |
| `CanvasBandOptions` | `LayoutBandOptions` |
| `CanvasFieldLabelOptions` | `LayoutFieldLabelOptions` |
| `CanvasObjectEvent` | `PartEvent` |
| `CanvasResizeEvent` | `PartResizeEvent` |
| `CanvasObjectKind` | `PartKind` |

### Not renamed

`series.visible` stays: it is not a switch but a state, which the legend
changes.

## For your own chart types

Import the building blocks from `facetviz/extend`; `facetviz` no longer has
them.

```ts
// Before
import { BaseSeries, LinearScale, Renderer } from 'facetviz';
// After
import { BaseSeries, LinearScale, Renderer } from 'facetviz/extend';
```

This covers `BaseSeries`, `SeriesRenderContext`, `SeriesCapabilities`,
`LinearScale`, `LogScale`, `CategoryScale`, `Scale` and `Renderer`. They are
experimental, and may change in any minor release.

To have `type` accept your chart type in TypeScript, name it:

```ts
declare module 'facetviz' {
  interface CustomChartTypes {
    threshold: true;
  }
}
```

## What no longer compiles

None of this changes how the code runs.

| Before | Now |
| --- | --- |
| `chart.series` | Private. For what is shown, `chart.legendItems`; for your data, `chart.options.series` |
| `chart.events` | Private. `chart.on(event, listener)` |
| `chart.options.title = …` | Read-only. `chart.update({ title: … })` |
| `chart.on(name, …)` with `name: string` | Type it `keyof ChartEventMap` |
| `(ev: any) => …` as a listener | Still fine; without the type, `ev` now has the event's own |

## What looks different

All of this came with 0.3.

| Change | If you want it as before, or had worked round it |
| --- | --- |
| A chart with no `yAxis` option draws no y axis line or tick marks | `yAxis: { lineWidth: 1, ticks: true }` |
| Error bars stand on their column | – |
| Annotations on a horizontal chart read `x` as the category and `y` as the value | If you had swapped them, swap them back |
| A date without a time (`'2024-01-01'`) keeps its day in every time zone | Remove any offset you added |
| Replacing the data leaves a drill-down; Reset zoom gives back your own `min` and `max` | – |
| Hidden series and slices are remembered by name, not by place | Give series names of their own |
| Stacks on two y axes stand side by side | – |

## New, and worth using

- `chart.update({ yAxis: { max: null } })` puts an option back to its default.
- `chart.setSize()` follows the container again.
- `locale: 'de-DE'` sets month names and number separators, and `words` the
  library's own text: see [Locale](API.md#locale).

The [changelog](../CHANGELOG.md) has every fix.
