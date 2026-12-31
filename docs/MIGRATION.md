# Migrating from 0.2 to 0.4

Most charts need no change to keep working: every option renamed in 0.4 still
works under its old name until 1.0, and says so once on the console. 0.3
changed how a few charts look. Coming from 0.3, start at step 3.

1. Upgrade, and look at the charts listed under
   [What looks different](#what-looks-different).
2. Undo any workaround listed there.
3. Fix what [TypeScript reports](#what-no-longer-compiles).
4. Open your pages and [rename](#renamed-options) what the console names:

   ```
   FacetViz: `chart.responsive` is now `chart.autoCompact`. The old name works until 1.0.
   ```

   Editors also strike the old names out.

## Renamed options

The value stays the same unless the table says otherwise. When both names are
given, the new one wins. `chart.options` reads back under the new names.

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

Import the building blocks from `facetviz/extend`. They also work from
`facetviz` until 1.0; as they are classes and types, not options, the console
says nothing about them.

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
