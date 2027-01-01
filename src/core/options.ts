/**
 * Public configuration types for FacetViz.
 *
 * The shape follows familiar declarative charting conventions so that users of similar
 * libraries can migrate with minimal changes:
 *
 *   new FacetViz(container, {
 *     chart: { type: 'column' },
 *     title: { text: 'My chart' },
 *     xAxis: { categories: [...] },
 *     yAxis: { title: { text: 'Values' } },
 *     series: [{ name: 'Series 1', data: [1, 2, 3] }]
 *   });
 *
 * Every field is optional unless a chart genuinely cannot render without it;
 * sensible defaults live in `defaults.ts`.
 */

import type { ThemeInput } from "./theme.js";
import type { FacetViz } from "./chart.js";
import type { Clearable } from "./utils.js";
import type { LocaleInput } from "./locale.js";
// Per-type option fields are colocated with the series that owns them and
// composed back into the public `PointOptions`/`SeriesOptions` here — mirrors
// how a chart library can keep each chart type's shape in its own
// module instead of one shared grab-bag interface. This import is type-only
// (erased at build) so it doesn't create a real runtime dependency from core
// on series/, even though the two files reference each other's types.
import type {
  BoxplotPointOptions,
  BoxplotSeriesOptions,
} from "../series/boxplot.js";
import type {
  DumbbellPointOptions,
  DumbbellSeriesOptions,
} from "../series/dumbbell.js";
import type { CandlestickPointOptions } from "../series/candlestick.js";
import type { BulletPointOptions } from "../series/bullet.js";
import type { WaterfallPointOptions, WaterfallSeriesOptions } from "../series/waterfall.js";
import type { SankeyPointOptions } from "../series/sankey.js";
import type { MapPointOptions, MapSeriesOptions } from "../series/map.js";
import type { DecompPointOptions, DecompSeriesOptions } from "../series/decomp.js";
import type { HeatmapSeriesOptions } from "../series/heatmap.js";
import type { GanttPointOptions } from "../series/gantt.js";
import type { CalendarPointOptions } from "../series/calendar.js";
import type { GaugeSeriesOptions } from "../series/gauge.js";
import type { BumpSeriesOptions } from "../series/bump.js";
import type { WaffleSeriesOptions } from "../series/waffle.js";
import type { HistogramSeriesOptions } from "../series/histogram.js";
import type { PieSeriesOptions } from "../series/pie.js";
import type { BubbleSeriesOptions } from "../series/bubble.js";
import type { ColumnOptions } from "../series/column.js";
import type { RadialBarSeriesOptions } from "../series/radialbar.js";
import type {
  ScatterPointOptions,
  ScatterSeriesOptions,
} from "../series/scatter.js";
import type { SparklineSeriesOptions } from "../series/sparkline.js";

/** Every built-in series/chart type. */
export type BuiltInChartType =
  | "bar" // horizontal bars
  | "column" // vertical bars
  | "arearange" // filled band between a low and high value
  | "areasplinerange" // smoothed range band
  | "line"
  | "spline" // smoothed line
  | "step" // step line
  | "area"
  | "areaspline"
  | "pie"
  | "donut" // pie with an inner radius
  | "scatter"
  | "jitter" // scatter with categorical x + random spread
  | "boxplot"
  | "dumbbell" // two connected points per category (low → high)
  | "lollipop" // zero-anchored stem + marker per category, a lighter column
  | "slope" // one line per series across x-categories (before/after comparison)
  | "butterfly" // two series mirrored back-to-back around a central axis
  | "columnrange" // rounded-capsule range bar (vertical; horizontal when inverted)
  | "radialbar" // bars drawn around a polar centre
  | "heatmap" // coloured grid of category × category cells
  | "bullet" // measure bar with qualitative bands and a target marker
  | "candlestick" // OHLC financial candles
  | "gauge" // radial dial for one or more values
  | "waterfall" // running cumulative increases / decreases
  | "histogram" // binned distribution of raw values
  | "timeline" // events placed along a line
  | "funnel" // narrowing stacked stages
  | "treegraph" // hierarchical node-link tree
  | "bubble" // scatter with a third value (z) driving marker size
  | "radar" // line/area over categories arranged around a polar centre
  | "sunburst" // multi-level radial hierarchy
  | "treemap" // hierarchy as nested rectangles sized by value
  | "map" // areas filled by their data, and dots by longitude and latitude
  | "decomp" // a total split into its parts, level by level
  | "sankey" // weighted flows between nodes
  | "calendar" // day-grid heatmap by date
  | "gantt" // duration bars per row
  | "marimekko" // variable-width 100% stacked columns
  | "errorbar" // low/high whiskers, usually overlaid
  | "tick" // column-width line at each value, not zero-anchored -- a dot plot
  | "path" // points joined in the order given: a connected scatter plot
  | "polygon" // a closed, filled shape through its points
  | "bump" // ranks over time: each series at its place among the others
  | "waffle" // shares of a whole as a grid of squares
  | "sparkline"; // tiny axis-less trend line, one per table cell/row

/**
 * Your own chart types, so `type` accepts them next to the built-in ones.
 * Add each one you register with `registerSeriesType()`:
 *
 *   declare module 'facetviz' {
 *     interface CustomChartTypes { threshold: true }
 *   }
 */
export interface CustomChartTypes {}

/** A built-in chart type, or one of your own (see {@link CustomChartTypes}). */
export type ChartType = BuiltInChartType | (keyof CustomChartTypes & string);

export type StackingMode = "normal" | "percent";

/** A single datum. Many shapes are accepted for author convenience. */
export type PointInput =
  | number // y only; x taken from index or categories
  | [number | string, number] // [x, y]
  | [number | string, number, number] // [x, low, high] for range/boxplot lows
  | PointOptions
  | null;

export interface PointOptions
  extends
    BoxplotPointOptions,
    DumbbellPointOptions,
    CandlestickPointOptions,
    BulletPointOptions,
    WaterfallPointOptions,
    SankeyPointOptions,
    MapPointOptions,
    DecompPointOptions,
    GanttPointOptions,
    CalendarPointOptions,
    ScatterPointOptions,
    ColumnOptions {
  x?: number | string;
  y?: number;
  /** Range / dumbbell charts (arearange, areasplinerange, dumbbell, columnrange,
   *  errorbar) — shared verbatim across all of them, so it stays here rather
   *  than colocated with any single one. */
  low?: number;
  high?: number;
  /** Line points: false draws the point (to join a line on) but takes no
   * hover, tooltip or click; a point of another series under it does. */
  hover?: boolean;
  /** Pie / categorical slices. */
  name?: string;
  /** Third value: variable-radius pie slice weight, or bubble marker size —
   *  shared between the two, so it stays here. */
  z?: number;
  /** Heatmap / sunburst / treemap cell or node measure — shared between them. */
  value?: number;
  /** Treegraph / sunburst / treemap node identity / parent link — shared between them. */
  id?: string;
  parent?: string;
  /** Drill-down: id of a `drilldown.series` entry to expand into on click. */
  drilldown?: string;
  /** Per-point colour override. */
  color?: string;
  /** Sunburst: the palette index a top-level piece takes, instead of its place. */
  colorIndex?: number;
  /** Treemap: keeps its room but isn't painted (a value left off the chart
   *  that still counts in the whole). */
  blank?: boolean;
  /** Treemap: laid out after its siblings (an "Other"). */
  last?: boolean;
  /** Column / bar / tick: this point's width as a share of its slot
   *  (see the series' `columnShare`). */
  columnShare?: number;
  /** Histogram: a bin's edges (set by the chart on the bins it draws). */
  x0?: number;
  x1?: number;
  /** Your own data for this point, handed back in tooltips
   * (`{point.custom.region}`), formatters and events. */
  custom?: Record<string, unknown>;
}

export interface SeriesOptions
  extends
    BoxplotSeriesOptions,
    WaterfallSeriesOptions,
    DumbbellSeriesOptions,
    GaugeSeriesOptions,
    HistogramSeriesOptions,
    BumpSeriesOptions,
    WaffleSeriesOptions,
    PieSeriesOptions,
    BubbleSeriesOptions,
    ScatterSeriesOptions,
    SparklineSeriesOptions,
    RadialBarSeriesOptions,
    MapSeriesOptions,
    DecompSeriesOptions,
    HeatmapSeriesOptions,
    ColumnOptions {
  /**
   * Where a radial bar's or a gauge's arc starts, in degrees.
   * @default `-90` (radial bars), `180` (gauges)
   */
  startAngle?: number;
  /**
   * Where a radial bar's or a gauge's arc ends, in degrees.
   * @default `180` (radial bars), `360` (gauges)
   */
  endAngle?: number;
  /** @default `chart.type` */
  type?: ChartType;
  name?: string;
  data: PointInput[];
  /** @default palette */
  color?: string;
  /**
   * Area/areaspline interior fill. A string uses a solid SVG paint; a linear
   * gradient uses object-bounding-box coordinates (0..1) by default.
   * @default series colour
   */
  fillColor?: AreaFillColor;
  /** Group id used for stacking / grouping. Series sharing a stack pile up. */
  stack?: string | number;
  stacking?: StackingMode;
  /**
   * Which axis (by index) this series binds to. Enables combo charts.
   * @default 0
   */
  xAxis?: 0 | 1;
  /** @default 0 */
  yAxis?: 0 | 1;
  /**
   * The pane it's drawn in, stacked down from 0 (side by side for horizontal
   * bars): with series in more than one pane, each pane has its own value
   * axis and scale and they share the category axis. See `panes`.
   */
  pane?: number;
  /** @default true */
  visible?: boolean;
  /**
   * Whether this series contributes an item to the chart legend.
   * @default true
   */
  showInLegend?: boolean;
  /**
   * A heading its legend item is listed under. Neighbouring series with the
   * same group share one heading; series without one stay as plain items.
   */
  legendGroup?: string;
  /**
   * Series with the same key share one legend item: the first one's, named
   * `legendLabel` when it has one. The item shows and hides them together.
   */
  legendKey?: string;
  /** The label of a `legendKey` item, in place of the series' name. */
  legendLabel?: string;
  /**
   * A background series (a bullet's bands): no hover, clicks, tooltip or
   * focus stop, and hidden from screen readers. Drawn only.
   */
  inert?: boolean;
  /**
   * A column, bar or tick's width as a share (0..1) of its slot in the
   * category, in place of a fixed `columnWidth`: it narrows with many
   * categories and with `groupPadding`, as a bar sized by its slot does.
   */
  columnShare?: number;
  /**
   * A tick's labels past the tick's end, along the category axis (above a
   * sideways tick), clear of a bar's own label beside it.
   */
  labelAtEnd?: boolean;
  /** @default 2 */
  lineWidth?: number;
  /**
   * Column/bar, pie/donut and box plot series: the outline of each bar,
   * slice or box. Unset keeps each type's own (none on bars, white between
   * slices, a darker shade around boxes); either one set draws it, the
   * other defaulting to the fill's colour or 1px. `borderWidth: 0` draws
   * none. Colours may carry their own alpha (`rgba(…)`).
   */
  borderColor?: string;
  borderWidth?: number;
  /** Line-family and area series: SVG dash pattern for the line, e.g. '6 4'
   * (dashed) or '1 4' (dotted). Unset draws a solid line. */
  dashStyle?: string;
  /**
   * Line-family series: opacity (0..1) of the line and its markers;
   * data labels have their own (`dataLabels.opacity`). Column/bar series: opacity of the bars' fill;
   * their data labels stay fully opaque. Scatter series: opacity of the
   * points' fill, also of points with their own color; their outline
   * stays opaque. Box plot series: opacity of the boxes' fill.
   * @default 1
   */
  opacity?: number;
  /** Areas in a stack: negative values hang below zero from a base of their
   * own, positive ones stand above, as columns do, rather than every series
   * on one running base (areas crossing zero, by default). */
  stackBySign?: boolean;
  /**
   * Line series: draw each straight segment shading from its start point's
   * color to its end point's, so per-point colors carry along the line.
   */
  blendPointColors?: boolean;
  /**
   * Generic shape-size override, interpreted per series type: rect
   * width/height for bar/column-family series, or tick's line length
   * (`columnWidth` wins if also set), stroke width for line-family series --
   * line/spline/step/area/slope/lollipop (`lineWidth` wins if also set) -- or
   * marker radius for scatter/jitter series (`radius` wins if also set). Lets
   * a caller reach for one property without knowing which specific option
   * name a given chart type uses.
   */
  size?: number;
  /** Marker configuration for point-based series. */
  marker?: MarkerOptions;
  /** @default disabled */
  dataLabels?: DataLabelOptions;
  /** Radar/area fill opacity (0 = line only). */
  fillOpacity?: number;
  /** Interaction states (hover scaling / highlight). */
  states?: { hover?: HoverStateOptions };
  /** Per-series tooltip formatter override. */
  tooltip?: SeriesTooltipOptions;
  /** Your own data for this series, handed back in formatters and events. */
  custom?: Record<string, unknown>;
}

export type GradientCoordinate = number | `${number}%`;
export type GradientOffset = number | `${number}%`;

export interface LinearGradientColor {
  linearGradient: {
    x1?: GradientCoordinate;
    y1?: GradientCoordinate;
    x2?: GradientCoordinate;
    y2?: GradientCoordinate;
    gradientUnits?: "objectBoundingBox" | "userSpaceOnUse";
  };
  /** `[offset, color]`, with an optional SVG stop opacity. */
  stops: Array<
    | [offset: GradientOffset, color: string]
    | [offset: GradientOffset, color: string, opacity: number]
  >;
}

export type AreaFillColor = string | LinearGradientColor;

export interface MarkerOptions {
  /** @default `false` (line/area), `true` (scatter, arearange) */
  enabled?: boolean;
  /** @default `4` (line/area), `5` (scatter) */
  radius?: number;
  /**
   * `line`: a thin line across the value axis, as in a barcode chart.
   * @default 'circle'
   */
  symbol?: "circle" | "square" | "diamond" | "triangle" | "rectangle" | "line";
  /** @default series colour */
  fillColor?: string;
  /** @default '#fff' */
  lineColor?: string;
  /** @default 1 */
  lineWidth?: number;
  /** @default 4 */
  height?: number; // for rectangle symbol only
  /** @default 4 */
  width?: number; // for rectangle symbol only
}

export interface DataLabelOptions {
  /**
   * Draw the label even where it overlaps one already drawn in the chart
   * (default false: a label that would overlap is left out).
   * @default false
   */
  allowOverlap?: boolean;
  /** A label that would overlap one already drawn moves up or down a line
   * or two to a clear place first, and is left out only if none is. */
  nudge?: boolean;
  /** @default false */
  enabled?: boolean;
  /** @default '{y}' */
  format?: string; // e.g. '{y}' or '{point.name}: {y}'
  formatter?: (ctx: LabelContext) => string;
  /** @default theme */
  color?: string;
  /** A label's own color from its point (e.g. red below zero); what it
   * returns wins over `color`, nothing returned keeps `color`. Column,
   * bar, line, area, scatter, bubble and waterfall labels. */
  colorOf?: (ctx: LabelContext) => string | null | undefined;
  /** Opacity (0..1) of the labels, text and background, apart from the
   * series' own `opacity`. Unset: fully opaque. */
  opacity?: number;
  /** @default '11px' */
  fontSize?: string;
  fontWeight?: string;
  /** `italic` slants the label. */
  fontStyle?: "normal" | "italic";
  /** `underline` or `line-through` the label. */
  textDecoration?: "none" | "underline" | "line-through";
  /** The label's font, a CSS font-family list (no `var()`: it is an SVG attribute). */
  fontFamily?: string;
  /**
   * Horizontal text alignment relative to the resolved label position.
   * @default natural
   */
  align?: "left" | "center" | "right";
  /**
   * Where the label sits relative to its point/bar/slice:
   *  - bar & column: `outside` (default, beyond the bar end), `inside` (just
   *    within the end), `center`, or `base` (at the zero baseline).
   *  - line / area / scatter: `top` (default), `bottom`, `center`, `left`, `right`.
   *  - pie / donut: inside-first by default (falling back to `outside` when a
   *    label does not fit); `outside` forces every label beyond the sector.
   *    `inside` explicitly selects the adaptive inside-first behaviour.
   * @default type-dependent
   */
  position?:
    | "outside"
    | "inside"
    | "center"
    | "base"
    | "top"
    | "bottom"
    | "left"
    | "right";
  /**
   * Bar & column: where the label sits across the bar — for columns
   * `start` is the left edge and `end` the right; for bars `start` is the
   * top edge and `end` the bottom. Default `center`.
   */
  crossAlign?: "start" | "center" | "end";
  /**
   * Extra pixel offset applied in the label's natural direction.
   * @default 0
   */
  distance?: number;
  /** Pixels to move the label right (negative: left), after placing it. */
  offsetX?: number;
  /** Pixels to move the label down (negative: up), after placing it. */
  offsetY?: number;
  /**
   * Rotate the label text (degrees).
   * @default 0
   */
  rotation?: number;
  /**
   * Label every `every`th point of the series only: points 0, n, 2n … in
   * the series' own order (its data's indexes, so gaps still count). Unset
   * or 1: every point. Line, area, scatter, bubble, column and bar.
   * @default 1
   */
  every?: number;
  /**
   * Label only the series' first point with a value, its last, or both
   * (`ends`), in the series' own order. Unset: every point (or every
   * `every`th). Line, area, scatter, bubble, column and bar.
   */
  only?: "first" | "last" | "ends";
  /** The first point with a value: its label's own settings over the
   * series' (e.g. `{ position: "left" }`). `enabled` shows or hides it. */
  first?: DataLabelPointOptions;
  /** The last point with a value: its label's own settings, as `first`. */
  last?: DataLabelPointOptions;
  /**
   * A point's own label settings, over the series' and `first` / `last`:
   * `enabled: false` hides its label, `true` shows it with the series'
   * labels off. Nothing returned: as the series. Line, area, scatter,
   * bubble, column and bar.
   */
  pointOf?: (ctx: LabelContext) => DataLabelPointOptions | null | undefined;
  backgroundColor?: string;
}

/** One point's data label settings, over its series'. */
export type DataLabelPointOptions = Omit<DataLabelOptions, "only" | "first" | "last" | "pointOf" | "every">;

export interface LabelContext {
  x: number | string;
  y: number | undefined;
  point: PointOptions;
  series: string;
  /** Point name (falls back to x). */
  name?: string | number;
  /** 0-based index of the point within its series. */
  index?: number;
  /** Resolved point/series colour. */
  color?: string;
  /** Range series low/high. */
  low?: number;
  high?: number;
  /** This point's value as a share of the series total (0–100). */
  percentage?: number;
  /** Sum of the series' values. */
  total?: number;
}

export interface TitleOptions {
  text?: string;
  /**
   * Render the title. Default `true` when text is present.
   * @default true
   */
  enabled?: boolean;
  /** @default 'center' */
  align?: "left" | "center" | "right";
  /** What `align` lines up with: the whole chart (default) or the plot
   * area, past the axis labels. Set on the title, it applies to the
   * subtitle too. */
  alignTo?: "chart" | "plot";
  /** Above the plot (default) or under everything else. Set on the title,
   * it applies to the subtitle too. */
  verticalAlign?: "top" | "bottom";
  /**
   * Space below the title block in pixels (above it, at the bottom).
   * @default auto
   */
  margin?: number;
  /**
   * Additional vertical offset applied to the rendered title.
   * @default 0
   */
  offsetY?: number;
  style?: Partial<CSSStyleDeclaration> | Record<string, string>;
}

export interface AxisTitleOptions {
  text?: string;
  /** Render the axis title. Default `true` when text is present. */
  enabled?: boolean;
  /**
   * Position along the axis.
   * @default 'center'
   */
  align?: "start" | "center" | "end";
  /**
   * Gap between the tick labels and title in pixels.
   * @default auto
   */
  margin?: number;
  /**
   * Additional offset away from the plot in pixels.
   * @default 0
   */
  offset?: number;
  /**
   * Polar x-axis placement. Ignored by Cartesian axes.
   * @default 'outer'
   */
  position?: "outer" | "center";
  style?: Record<string, string>;
  /** A second, smaller line beyond the title. */
  subtitle?: string;
  subtitleStyle?: Record<string, string>;
}

export interface AxisLabelOptions {
  /** @default true */
  enabled?: boolean;
  /** @default '{value}' */
  format?: string; // '{value}'
  formatter?: (value: number | string) => string;
  /** @default 0 */
  rotation?: number;
  /**
   * Candidate rotations used when horizontal category labels overlap.
   * The first rotation that fits is selected before labels are thinned.
   * @default [0]
   */
  autoRotation?: number[];
  /**
   * Horizontal category labels too wide for their slot are drawn smaller,
   * down to this size in px (`true`: 9), before they're tilted, cut short
   * or thinned. The label's set size stays the largest. Default off.
   */
  shrinkToFit?: boolean | number;
  /**
   * Draw every Nth label. Automatic collision handling may choose a larger step.
   * @default auto
   */
  step?: number;
  /** Maximum rendered width of one label in pixels. */
  maxWidth?: number;
  /**
   * What to do when a label exceeds `maxWidth`.
   * @default 'ellipsis'
   */
  overflow?: "ellipsis" | "hide";
  /** Category axes thinned to every Nth label: the last one is drawn too
   *  (the one before it left out when too close), e.g. a closing total. */
  keepLast?: boolean;
  /**
   * A second line under each category label along the bottom (unrotated),
   * in its own colour: e.g. each bar's change, red for a fall and green for
   * a rise. Called with the category and its index; nothing, no line.
   */
  subLabel?: (category: string, index: number) => SubLabel | null | undefined;
  /**
   * Category labels' alignment: along the bottom, where a label sits in its
   * category's slot (centred by default); up the side, in the labels'
   * column (against the axis, right, by default). Lines under a label
   * (subLabel) move with it.
   */
  align?: 'left' | 'center' | 'right';
  /** Up the side: a label at the top, middle (default) or bottom of its
   *  category's slot, its lines with it. */
  verticalAlign?: 'top' | 'middle' | 'bottom';
  /**
   * Unrotated labels along the bottom that don't fit their slot break onto
   * a second line at a space (both lines fitting) before being cut short.
   * @default false
   */
  wrap?: boolean;
  /**
   * Polar x-axis placement. `inner` curves category labels around the centre
   * hole; ignored by Cartesian axes.
   * @default 'outer'
   */
  position?: "outer" | "inner";
  /**
   * Gap from the axis line in pixels. On Cartesian axes, positive values move
   * labels farther away from the plot. On polar x-axes, positive values move
   * inner labels toward the centre, outer labels away from the plot, and
   * inverted radial labels beside the vertical radius.
   * @default contextual
   */
  offset?: number;
  style?: Record<string, string>;
}

export interface AxisOptions {
  /**
   * This axis's address, reported in part events (`data-fv-id` on
   * its elements). Defaults to `xAxis[0]`, `xAxis[1]`, `yAxis[0]`, `yAxis[1]`.
   */
  id?: string;
  /**
   * Render the axis at all. When false, no line/ticks/labels/grid are drawn
   *  and no space is reserved for it.
   * @default true
   */
  enabled?: boolean;
  /** @deprecated Use `enabled`. Works until 1.0. */
  visible?: boolean;
  /**
   * Place the axis on the opposite side: y-axis → right, x-axis → top.
   * @default false
   */
  opposite?: boolean;
  /** Category labels for a categorical axis. */
  categories?: string[];
  /** @default inferred */
  type?: "linear" | "log" | "category" | "datetime";
  /** Draw a vertical/horizontal guide line at the hovered position. */
  crosshair?: boolean;
  title?: AxisTitleOptions;
  /** @default data min */
  min?: number;
  /** @default data max */
  max?: number;
  /** Approximate number of ticks (linear axes). */
  /**
   * Approximate number of ticks on a linear axis.
   * @default 4
   */
  tickCount?: number;
  /** @default enabled */
  labels?: AxisLabelOptions;
  /** SVG dash array for major grid lines, for example `'6 3'`. */
  gridLineDashStyle?: string;
  /**
   * On a category axis: grid lines through each category ('on', the
   * default) or between neighbouring categories ('between').
   * @default 'on'
   */
  gridLinePlacement?: 'on' | 'between';
  /** @default `1` on a value axis; none on a category axis */
  gridLineWidth?: number;
  /** @default '#e6e6e6' */
  gridLineColor?: string;
  /**
   * Fill every other category band across the plot area. Only applies to
   * categorical axes; the intervening bands retain the chart background.
   */
  alternateGridColor?: string;
  /**
   * Spacing between minor grid lines on continuous axes. A positive number
   * uses data units; `'auto'` divides each major-tick interval into fifths.
   * Minor grid lines are disabled when this option is omitted.
   */
  minorTickInterval?: number | "auto";
  /**
   * Minor grid line thickness. Default `1` when minor grid lines are enabled.
   * @default 1
   */
  minorGridLineWidth?: number;
  /**
   * Minor grid line colour. Defaults to `gridLineColor`.
   * @default major colour
   */
  minorGridLineColor?: string;
  /**
   * SVG dash array for minor grid lines.
   * @default '2 2'
   */
  minorGridLineDashStyle?: string;
  /**
   * Tick marks' length in px (default 5; outside, at most 8, to leave the
   * labels clear), color (default the axis line's), and side.
   * @default 5
   */
  tickLength?: number;
  /** @default axis line's */
  tickColor?: string;
  /** @default 'outside' */
  tickPosition?: "outside" | "inside";
  /** A dotted line across the plot at zero, when the axis's range runs
   * through it (continuous axes); an object sets its color, width and dash. */
  zeroLine?: boolean | { color?: string; width?: number; dashStyle?: string };
  /** Short tick marks at the minor intervals (with `minorTickInterval`;
   * `minorGridLineWidth: 0` keeps the ticks without the grid lines). */
  minorTicks?: boolean;
  /** @default '#ccd6eb' */
  lineColor?: string;
  /**
   * The axis line's width, px. Default 1; a y axis's 0 (none), except on a polar chart.
   * @default `1`; `0` on a y axis
   */
  lineWidth?: number;
  /** Draw the small tick marks between the axis line and its labels. Default
   * true; a y axis's false, except on a polar chart. */
  ticks?: boolean;
  /** Reference lines drawn across the plot at fixed axis values. */
  plotLines?: PlotLineOptions[];
  /** Shaded reference bands spanning an axis value interval. */
  plotBands?: PlotBandOptions[];
  /**
   * Reverse the axis direction.
   * @default false
   */
  reversed?: boolean;
  /**
   * `true`: the axis always reaches zero. `false`: it never forces zero, not
   * even under columns and areas (which reach zero by default).
   */
  startOnZero?: boolean;
  /**
   * Value axis: run out to the next round tick at each end. `false` ends it
   * at the data.
   * @default true (false for bump charts)
   */
  roundEnds?: boolean;
  /**
   * How a repeated axis shares its range: `uniform` gives it one range across
   * every pane row (or column) it spans, `independent` each its own; `auto`
   * (default) is uniform. For fixed ends, set `min` / `max`.
   */
  range?: {
    /** `"fixed"` is an older way to set `min` / `max`, and works until 1.0. */
    mode?: "auto" | "uniform" | "independent" | "fixed";
    /** @deprecated Use the axis's `min`. Works until 1.0. */
    start?: number | "auto";
    /** @deprecated Use the axis's `max`. Works until 1.0. */
    end?: number | "auto";
    /** @deprecated Use the axis's `startOnZero`. Works until 1.0. */
    includeZero?: boolean;
  };
  /**
   * With `type: 'log'`: `positive` (default) skips values at or below zero;
   * `symmetric` runs through zero, logarithmic either side of it. `base`
   * sets which powers the ticks fall on (default 10).
   */
  log?: { mode?: "positive" | "symmetric"; base?: number };
  /** Major ticks every `tickInterval` (data units) from `tickOrigin`; `'none'` draws no ticks, labels or grid lines. */
  tickInterval?: number | "none";
  /** Where fixed ticks start counting from. Default 0. */
  tickOrigin?: number;
  /** The axis band's thickness in px (width beside the plot, height below or above). Default measured. */
  size?: number;
  /** On a second value axis: the first axis's range and ticks, so both read on one scale. */
  sync?: boolean;
  /**
   * On a second value axis with its own range: ticks on the first axis's
   * grid lines (as many, at the same heights) and zero level with the
   * first axis's zero, so the two read against one grid.
   * @default false
   */
  alignTicks?: boolean;
  /**
   * With `alignTicks`: zero level with the first axis's zero, the first
   * axis growing a step past zero when it needs to. Default true; false
   * keeps only the shared grid lines, each axis from its own values.
   */
  alignZero?: boolean;
  /**
   * Dimension splitting: bind this axis to a data dimension so the chart
   * is broken into a grid of panels (small multiples). See `trellis`.
   */
  dimension?: string;
  /**
   * Nested axis: two or more dimension field names to arrange as
   * a hierarchy along this axis. The measure (`y`) is aggregated (summed) for
   * each leaf combination and the axis renders grouped headers with dividers —
   * the look produced when several dimensions are placed on one axis.
   */
  dimensions?: string[];
  /**
   * Nested axis: which lines divide it. `'groups'` (default) draws one
   * where a group changes, through the plot and its labels, and none
   * between the innermost values within a group (no line between columns,
   * as on a plain category axis); `'all'` draws one between every leaf as
   * well; `'none'` draws none. The baseline stays either way (`lineWidth: 0`
   * hides it).
   * @default 'groups'
   */
  groupLines?: "groups" | "all" | "none";
  /**
   * Aggregation used when collapsing points into nested-axis leaves.
   * @default 'sum'
   */
  aggregate?: "sum" | "avg" | "count" | "min" | "max";
}

export interface PlotLineOptions {
  /** Axis value the line is drawn at. */
  value: number | string;
  /** @default '#e63946' */
  color?: string;
  /** @default 1.5 */
  width?: number;
  /** Dash pattern, e.g. '4 3'. */
  dashStyle?: string;
  /**
   * Stacking order relative to the series (default drawn above grid, below series).
   * @default 'below'
   */
  zIndex?: "above" | "below";
  /**
   * Draws the line across only some categories of the other axis, not the
   * whole plot: the categories whose values start with these. On a nested
   * axis, outer values first (`['East']` is every category under East,
   * `['East', 'Phones']` one); on a plain category axis, one category.
   * Matching nothing draws nothing.
   */
  group?: Array<number | string>;
  /** With `group`: the part of a category step left clear at each end (0–0.5). */
  groupPadding?: number;
  /**
   * Small multiples (`trellis`): drawn only in the panel whose split
   * fields have these values, by field (`{ Region: 'South' }`); `group`
   * then picks categories inside it. Unset: in every panel.
   */
  panel?: Record<string, string>;
  label?: {
    text: string;
    /**
     * Horizontal position along the line. For a y-axis (horizontal) line
     * this is where along its length the label sits; for an x-axis
     * (vertical) line it's which side of the line the label sits on
     * (`'center'` places it directly on the line). Defaults to an
     * automatic side pick that avoids running off the plot edge.
     */
    align?: "left" | "center" | "right";
    /**
     * Vertical position relative to the line. `'above'`/`'below'` hug the
     * line itself for a y-axis (horizontal) line; for an x-axis (vertical)
     * line — which has no "above/below the line" — this instead places the
     * label near the top or bottom of the plot. Defaults to `'above'`.
     */
    verticalAlign?: "above" | "below";
    color?: string;
  };
}

export interface PlotBandOptions {
  /** Band start value (inclusive). */
  from: number | string;
  /** Band end value. */
  to: number | string;
  /** @default `rgba(70,130,180,0.12)` */
  color?: string;
  /** An outline around the band. */
  borderColor?: string;
  borderWidth?: number;
  /** Drawn above the series instead of under them. */
  zIndex?: "above" | "below";
  /** Across only some categories of the other axis, as a plot line's `group`. */
  group?: Array<number | string>;
  /** With `group`: the part of a category step left clear at each end (0–0.5). */
  groupPadding?: number;
  /** Only in one panel of small multiples, as a plot line's `panel`. */
  panel?: Record<string, string>;
  /**
   * Whiskers out of the band's middle to two values, with a cap at each, so
   * a band reads as a box plot's box. Drawn in `borderColor`.
   */
  whiskers?: [number, number];
  label?: { text: string; align?: "left" | "center" | "right"; color?: string };
}

export interface HoverStateOptions {
  /** @default true */
  enabled?: boolean;
  /** Scale multiplier applied to a point on hover, e.g. 1.06. */
  scale?: number;
  /**
   * Brighten the point colour on hover by this ratio (0..1).
   * @default 0.08
   */
  brightness?: number;
  /**
   * Outline the point on hover with a border this wide, in px (default 0: none).
   * @default 0
   */
  borderWidth?: number;
  /**
   * The hover border's color (default: a darker shade of the point's own).
   * @default darker shade of the point's color
   */
  borderColor?: string;
}

export interface TooltipOptions {
  /** @default true */
  enabled?: boolean;
  /**
   * Token string, e.g. '<b>{series}</b><br/>{x}: {y}'. Shown as HTML: the
   * values are escaped, the format itself is not, so do not take it from
   * someone you do not trust.
   */
  format?: string;
  /** Returns the tooltip's HTML. Nothing in it is escaped. */
  formatter?: (ctx: TooltipContext) => string;
  /** @default false */
  shared?: boolean;
  backgroundColor?: string;
  borderColor?: string;
  /** Tooltip text colour. */
  color?: string;
  valueSuffix?: string;
  valuePrefix?: string;
  valueDecimals?: number;
}

export type SeriesTooltipOptions = Pick<
  TooltipOptions,
  "enabled" | "format" | "formatter" | "valueSuffix" | "valuePrefix" | "valueDecimals"
>;

export interface TooltipContext {
  series: string;
  /** Index of the series in `options.series`, and its options as given. */
  seriesIndex?: number;
  seriesOptions?: SeriesOptions;
  x: number | string;
  y: number | undefined;
  point: PointOptions;
  color: string;
  /** Point name (falls back to x). */
  name?: string | number;
  /** 0-based index of the point within its series. */
  index?: number;
  /** This point's value as a share of the series total (0–100). */
  percentage?: number;
  /** Sum of the series' values. */
  total?: number;
  /** Bump chart: the point's rank, from 1. */
  rank?: number;
  /** Range series low/high. */
  low?: number;
  high?: number;
  /** Boxplot five-number summary. */
  box?: {
    min: number;
    q1: number;
    median: number;
    q3: number;
    max: number;
    outliers?: number[];
  };
  /** All points sharing this x, when `shared` is enabled. */
  points?: TooltipContext[];
}

/**
 * A gradient legend entry standing for a run of series, e.g. one series per
 * value of a numeric field drawn in shades of one colour.
 */
export interface LegendColorScale {
  /** Text before the bar. */
  label?: string;
  /** Labels at the low and high ends of the bar. */
  min: string;
  max: string;
  /** Colours from low to high, spaced evenly along the bar. */
  colors: string[];
  /** Where zero falls along the bar (0 … 1), marked with a tick, when the
   * values run either side of it. */
  zero?: number;
  /** Indexes of the series the scale stands for; clicking it toggles them together. */
  series?: number[];
}

/** What a colour means when points take it by a value of theirs rather
 * than by series: a swatch per value, under a heading. */
export interface LegendColorKey {
  /** The heading: what the values are of. */
  label?: string;
  items: { label: string; color: string }[];
}

export interface LegendOptions {
  /** @default true */
  enabled?: boolean;
  /**
   * Gradient entries drawn before the series items. Hide the series they
   * stand for with `showInLegend: false`. A legend with a scale renders even
   * with a single entry.
   */
  colorScales?: LegendColorScale[];
  /**
   * Swatches drawn after the colour scales, before the series items; they
   * don't toggle anything. A legend with a key renders even with a single
   * entry.
   */
  colorKeys?: LegendColorKey[];
  /**
   * The order of the series items, by their `legendKey` (else the series'
   * name). Listed items take the places of the listed ones in this order;
   * items not listed stay where they are. Series order (stacking, colours)
   * is unchanged.
   */
  order?: string[];
  /**
   * Horizontal alignment (top/bottom legends) or which side (vertical legends).
   * @default 'center'
   */
  align?: "left" | "center" | "right";
  /**
   * Vertical placement for a horizontal legend.
   * @default 'bottom'
   */
  verticalAlign?: "top" | "bottom";
  /**
   * Item flow. `horizontal` (default) → a strip at top/bottom; `vertical` →
   * a stacked column placed on the left or right (per `align`).
   * @default 'horizontal'
   */
  layout?: "horizontal" | "vertical";
  /**
   * Gap between the legend and adjacent chart content in pixels.
   * @default contextual
   */
  margin?: number;
  /**
   * Padding around the legend items in pixels.
   * @default 0
   */
  padding?: number;
  /**
   * Horizontal translation applied after the legend is laid out.
   * @default 0
   */
  offsetX?: number;
  /**
   * Vertical translation applied after the legend is laid out.
   * @default 0
   */
  offsetY?: number;
  /**
   * Gap between the colour symbol and its label.
   * @default 6
   */
  symbolPadding?: number;
  /** A short note after an item's name, smaller and lighter (e.g. what a
   *  pie slice's value is); long ones are cut, the whole note on hover. */
  itemNote?: (label: string) => string | null | undefined;
  /**
   * Gap after each item in a horizontal legend.
   * @default 18
   */
  itemGap?: number;
  /**
   * Gap between rows/items.
   * @default 6
   */
  rowGap?: number;
  itemStyle?: Record<string, string>;
}

export interface PlotOptions {
  /** Defaults applied to every series. */
  series?: Partial<SeriesOptions>;
  /** Per-type defaults, e.g. { column: { stacking: 'normal' } }. */
  [type: string]: Partial<SeriesOptions> | undefined;
}

/** One header level, set by its field name in `layout.headers`. */
export interface LayoutHeaderOptions {
  /** Draw this level. When false, it takes no room. Default true. */
  enabled?: boolean;
  /** @deprecated Use `enabled`. Works until 1.0. */
  visible?: boolean;
  /** Its band's thickness in px: height across columns, width down rows. */
  size?: number;
  label?: {
    /** CSS-like text style, e.g. `{ fontWeight: '600', color: '#333' }`. */
    style?: Record<string, string>;
    /** Degrees; down rows a header cell's text runs along it at 90 / -90. */
    rotation?: number;
    /** `{value}` template, as on axis labels. */
    format?: string;
  };
  /** Fill behind this level's cells. */
  background?: string;
}

/** Lines between header groups, through the panes and the header levels. */
export interface LayoutDividerOptions {
  /**
   * Which changes draw a line: a header `level` number (that level and every
   * level outside it), `'all'` (every category too) or `'none'`. Default: every
   * header level.
   */
  level?: number | "all" | "none";
  color?: string;
  width?: number;
  dashStyle?: string;
}

/** Every other group shaded, across the panes and its header cells. */
export interface LayoutBandOptions {
  /** Pane fill of the shaded groups. */
  color?: string;
  /** Header cell fill of the shaded groups. Default none. */
  headerColor?: string;
  /** The header level whose groups alternate. Default the innermost. */
  level?: number;
  /** Groups per band. Default 1. */
  size?: number;
}

/** The names of the header fields, beside their levels. */
export interface LayoutFieldLabelOptions {
  enabled?: boolean;
  /** @deprecated Use `enabled`. Works until 1.0. */
  visible?: boolean;
  /** Text in place of the field's name, e.g. `Region / Segment` naming
   * the field along the axis inside the panels too. */
  text?: string;
  style?: Record<string, string>;
}

export interface LayoutOptions {
  /** Px between panes of a chart with series in several panes. Default 16. */
  paneGap?: number;
  /**
   * Series in panes (`series.pane`): stacked down as rows, or side by side
   * as columns. Default rows, columns for horizontal bars (along the value
   * axis, sharing the category axis). The other way each pane has its own
   * value axis and category labels. Inside small multiples the panes are
   * the innermost rows or columns, a value scale per pane shared across
   * the panels.
   */
  paneLayout?: "rows" | "columns";
  /**
   * How panes take the chart's room: `entire` (default) fills it both ways;
   * `width` fits pane columns to the width with fixed-height pane rows,
   * `height` the other way round, `standard` fixes both. With a fixed
   * direction the chart grows (or shrinks) to the panes' natural size,
   * so a host can scroll it.
   */
  fit?: "entire" | "width" | "height" | "standard";
  /**
   * Fixed pane sizes in px: `width` per pane column (per category on a
   * nested axis), `height` per pane row. Defaults 200 / 160 (40 / 24 per category).
   */
  cell?: { width?: number; height?: number };
  /**
   * Axis settings by address (`xAxis[0]`, `yAxis[1]`, or an axis's own
   * `id`), laid over that axis's options.
   */
  axes?: Record<string, AxisOptions>;
  /** Per header level, by field name. */
  headers?: Record<string, LayoutHeaderOptions>;
  /** Dividers between column groups / row groups. */
  dividers?: { columns?: LayoutDividerOptions; rows?: LayoutDividerOptions };
  banding?: { columns?: LayoutBandOptions; rows?: LayoutBandOptions };
  fieldLabels?: { columns?: LayoutFieldLabelOptions; rows?: LayoutFieldLabelOptions };
}

/** One pane of a chart with series in several panes. */
export interface PaneOptions {
  /** Its value axis: laid over the chart's `yAxis`. */
  yAxis?: AxisOptions;
  /** Its share of the room, against the others' (default 1). */
  weight?: number;
}

/** Small-multiples configuration. */
export interface TrellisOptions {
  /** Dimension used to split panels horizontally (columns of the grid). */
  columns?: string;
  /** Dimension used to split panels vertically (rows of the grid). */
  rows?: string;
  /**
   * The column panels' values in order (others after, as found). By default
   * panels go in the order their values are first met in the points, which
   * on a numeric x axis is the order of the x values.
   */
  columnOrder?: string[];
  /** The row panels' values in order, as `columnOrder`. */
  rowOrder?: string[];
  /**
   * Gap in px between panels.
   * @default `0` / `16`
   */
  gap?: number;
  /**
   * Share the y scale across all panels.
   * @default true
   */
  sharedY?: boolean;
  /**
   * Share the x scale across all panels.
   * @default true
   */
  sharedX?: boolean;
  /**
   * Render as a cross-tab table: a single shared y-axis on the left and
   * x-axis along the bottom, with row/column dimension names shown once as
   * headers rather than repeating a full axis in every cell.
   * @default true
   */
  table?: boolean;
}

export interface AnnotationOptions {
  /** X-axis value (the category, also on a horizontal chart). Omit to anchor the annotation to the plot centre. */
  x?: number | string;
  /** Y-axis value. Omit to anchor the annotation to the plot centre. */
  y?: number;
  text?: string;
  /** Visual form. `callout` draws a connector from the data point to the label. */
  shape?: "label" | "callout" | "circle";
  /** Horizontal label offset from the data anchor. */
  dx?: number;
  /** Vertical label offset from the data anchor. */
  dy?: number;
  /** Radius for the anchor marker or circle annotation. */
  radius?: number;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  padding?: number;
  style?: Record<string, string>;
  /** Axis indices used to resolve the data position. */
  xAxis?: 0 | 1;
  yAxis?: 0 | 1;
  /** Draw below or above the series. Default `'above'`. */
  zIndex?: "below" | "above";
}

/** A text block positioned relative to the chart edges or centre. */
export interface ChartTextOptions {
  text: string;
  /** Render this text block. Default `true`. */
  enabled?: boolean;
  /** Horizontal chart anchor. Default `'left'`. */
  align?: "left" | "center" | "right";
  /** Vertical chart anchor. Default `'top'`. */
  verticalAlign?: "top" | "center" | "bottom";
  /** Additional horizontal displacement in pixels. */
  offsetX?: number;
  /** Additional vertical displacement in pixels. */
  offsetY?: number;
  color?: string;
  style?: Partial<CSSStyleDeclaration> | Record<string, string>;
  /** Distance between baselines for multiline text. Defaults to 1.2 × font size. */
  lineHeight?: number;
  /** Clockwise rotation in degrees around the text anchor. */
  rotation?: number;
  /** Additional class placed on this text block's SVG group. */
  className?: string;
}

export interface ResponsiveCondition {
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
}

export type ResponsiveChartOptions = Partial<
  Pick<
    ChartOptions,
    | "chart"
    | "title"
    | "subtitle"
    | "xAxis"
    | "yAxis"
    | "tooltip"
    | "legend"
    | "trellis"
    | "annotations"
    | "texts"
    | "accessibility"
  >
>;

export interface ResponsiveRule {
  condition: ResponsiveCondition;
  /** Options deep-merged for the duration of a matching render. */
  options: ResponsiveChartOptions;
}

/** Chart-wide events. Individual point events are wired through series. */
export interface ChartEvents {
  load?: (chart: FacetViz) => void;
  render?: (chart: FacetViz) => void;
  click?: (ev: FacetVizPointEvent) => void;
  /** A part of the chart that isn't a mark (an axis, axis title, the plot area, a title…) clicked. */
  partClick?: (ev: PartEvent) => void;
  /** Such a part double-clicked. */
  partDoubleClick?: (ev: PartEvent) => void;
  /**
   * An axis band or header level dragged to a new thickness. Setting this
   * puts a resize handle on each band's edge facing the panes. `phase` is
   * `move` while dragging and `end` on release; facetviz only reports it —
   * store `size` in `layout.axes[id].size` / `layout.headers[id].size`.
   */
  partResize?: (ev: PartResizeEvent) => void;
  /** With a fixed `layout.fit`: the size the chart took to hold its panes. */
  layoutNaturalSize?: (size: { width: number; height: number }) => void;
  /**
   * Such a part right-clicked. When set, the browser's own context menu
   * doesn't open over it.
   */
  partContextMenu?: (ev: PartEvent) => void;
  /** @deprecated Use `partClick`. Works until 1.0. */
  canvasClick?: (ev: PartEvent) => void;
  /** @deprecated Use `partDoubleClick`. Works until 1.0. */
  canvasDoubleClick?: (ev: PartEvent) => void;
  /** @deprecated Use `partResize`. Works until 1.0. */
  canvasResize?: (ev: PartResizeEvent) => void;
  /** @deprecated Use `layoutNaturalSize`. Works until 1.0. */
  canvasNaturalSize?: (size: { width: number; height: number }) => void;
  /** @deprecated Use `partContextMenu`. Works until 1.0. */
  canvasContextMenu?: (ev: PartEvent) => void;
}

/**
 * The kinds of part a part event can report. `grid` is an axis's
 * grid lines or alternate bands, `plotLine` / `plotBand` its reference
 * lines and bands; each carries the axis's id.
 */
export type PartKind =
  | "axis"
  | "axisTitle"
  | "grid"
  | "plotLine"
  | "plotBand"
  | "plotArea"
  | "title"
  | "subtitle"
  | "legend"
  | "header"
  | "fieldLabel";

export interface PartResizeEvent {
  phase: "move" | "end";
  kind: "axis" | "header";
  /** The axis's id, or the header's field. */
  id: string;
  /** The new thickness in px. */
  size: number;
  /** Which side of the panes the band is on. */
  side: "left" | "right" | "top" | "bottom";
}

export interface PartEvent {
  type: "click" | "dblclick" | "contextmenu";
  kind: PartKind;
  /** The part's address: an axis's id, `plotArea`, `title`, `subtitle`, `legend`; a header's field. */
  id: string;
  /** A header cell's value, outer levels first (`['East', 'Tech']`); on an
   * `axis`, the category whose label it was (`['West']`); on the `legend`,
   * the item's label (`['Tech']`). */
  path?: string[];
  /** Which copy of a repeated part, e.g. a small-multiples cell (`row:col`). */
  instance?: string;
  domEvent: MouseEvent;
}

export interface SeriesEvents {
  click?: (ev: FacetVizPointEvent) => void;
  /**
   * A point right-clicked (or its menu key / Shift+F10 pressed while it has
   * focus). When set, the browser's own context menu doesn't open.
   */
  contextMenu?: (ev: FacetVizPointEvent) => void;
  mouseOver?: (ev: FacetVizPointEvent) => void;
  mouseOut?: (ev: FacetVizPointEvent) => void;
  legendItemClick?: (ev: LegendItemClickEvent) => void;
}

/** A legend item clicked: the series or point it stands for, and whether that now shows. */
export interface LegendItemClickEvent {
  series: string;
  visible: boolean;
}

/** What `chart.on()` listens to, and what each listener is given. */
export interface ChartEventMap {
  /** After every render. */
  render: FacetViz;
  "point:click": FacetVizPointEvent;
  "point:contextMenu": FacetVizPointEvent;
  "point:mouseOver": FacetVizPointEvent;
  "point:mouseOut": FacetVizPointEvent;
  /** A point's `drilldown` series is shown. */
  drilldown: { id: string; series: SeriesOptions };
  /** Back up a level. */
  drillup: Record<string, never>;
}

export interface FacetVizPointEvent {
  type: "click" | "contextMenu" | "mouseOver" | "mouseOut";
  seriesName: string;
  seriesIndex: number;
  pointIndex: number;
  x: number | string;
  y: number | undefined;
  point: PointOptions;
  /** Original DOM event, when available. */
  domEvent?: Event;
}

/** Enter animation on first render (and on data updates). */
export interface AnimationOptions {
  enabled?: boolean;
  /** Duration in ms (default 600). */
  duration?: number;
  /** CSS easing (default 'cubic-bezier(0.22, 1, 0.36, 1)'). */
  easing?: string;
}

/** Drag-to-zoom / pan configuration. */
export interface ZoomOptions {
  /** Axis to zoom by drag-select. `false` disables. */
  type?: "x" | "y" | "xy" | false;
}

/** High-volume canvas "boost" rendering. */
export interface BoostOptions {
  enabled?: boolean;
  /** Auto-enable boost once a boostable series exceeds this many points, or all of them together ten times it (default 1500). */
  threshold?: number;
}

/** Controls bounded streaming appends. The limit applies to raw source data. */
export interface AppendDataOptions {
  /** Retain only the newest N source points after appending. */
  maxPoints?: number;
}

export interface AccessibilityPointContext {
  seriesName: string;
  seriesIndex: number;
  pointIndex: number;
  x: number | string;
  y?: number;
  low?: number;
  high?: number;
  point: PointOptions;
}

/** Accessibility hints applied to the chart and its rendered data points. */
export interface AccessibilityOptions {
  /** @default true */
  enabled?: boolean;
  /**
   * Overrides the auto description (defaults to the chart title).
   * @default chart title or generated summary
   */
  description?: string;
  /**
   * Enable roving keyboard navigation across rendered SVG data points.
   * Arrow keys move between points; Home/End jump to the first/last point;
   * Enter/Space activate the same click path as a pointer.
   * @default true
   */
  keyboardNavigation?: boolean;
  /**
   * A button, seen while it has the keyboard focus, that opens the chart's
   * data as a table. `true` offers it on every chart, `false` on none.
   * @default on charts drawn on canvas
   */
  dataTable?: boolean;
  /**
   * Override the screen-reader label generated for each rendered point.
   * @default generated label
   */
  pointDescriptionFormatter?: (ctx: AccessibilityPointContext) => string;
}

export type ChartValidationSeverity = "error" | "warning";

export interface ChartValidationIssue {
  /** Stable machine-readable identifier, e.g. `series.data.required`. */
  code: string;
  severity: ChartValidationSeverity;
  /** Dot/bracket path into the supplied configuration. */
  path: string;
  message: string;
  suggestion?: string;
}

export interface ChartValidationResult {
  valid: boolean;
  errors: ChartValidationIssue[];
  warnings: ChartValidationIssue[];
  issues: ChartValidationIssue[];
}

export interface ChartValidationOptions {
  /** `warn` logs issues, `error` throws on errors, `silent` only calls `onIssue`. */
  mode?: "warn" | "error" | "silent";
  onIssue?: (issue: ChartValidationIssue) => void;
}

/** A drill-down series shown when a point with a matching `drilldown` id is clicked. */
export interface DrilldownSeries extends SeriesOptions {
  id: string;
}
export interface DrilldownOptions {
  series: DrilldownSeries[];
}

/**
 * What `chart.update()` takes: any part of the options, with `null` to clear a
 * setting back to its default.
 */
export type ChartOptionsUpdate = Clearable<Partial<ChartOptions>>;

export interface ChartOptions {
  /** @default {} */
  chart?: {
    /** @default 'line' */
    type?: ChartType;
    /** @default container width */
    width?: number;
    /** @default 400 */
    height?: number;
    /** @default theme background */
    backgroundColor?: string;
    /** @default [16,16,16,16] */
    spacing?: [number, number, number, number]; // top right bottom left
    /**
     * px between the plot and the chart's edge (inside `spacing`) on each
     * side with no visible axis: one number, or top, right, bottom, left.
     * Default 6 above and below, 8 at the sides. 0 lets columns and areas
     * stand right on the bottom edge, e.g. level with text beside them.
     * @default `6` / `8`
     */
    plotPadding?: number | [number, number, number, number];
    /** @default false */
    inverted?: boolean;
    /** @default false */
    polar?: boolean;
    /**
     * Donut-style hole in a general polar chart. A number is pixels; a
     * percentage string is relative to the outer radius, e.g. `'35%'`.
     * @default 0
     */
    polarInnerSize?: number | string;
    /**
     * Fill of the polar centre hole. Defaults to the chart background.
     * @default chart background
     */
    polarInnerBackgroundColor?: string;
    /**
     * Angular grid dividers. `spoke` draws through category centres;
     * `sector` draws category boundaries so each wedge is outlined.
     * @default 'spoke'
     */
    polarGridLineMode?: "spoke" | "sector";
    /**
     * Shape of a general polar chart's value rings. `circle` (default), or
     * `polygon`: straight edges between the categories' spokes, as a radar's
     * web. Needs categories on the angular axis (3 or more); otherwise
     * circles. Ignored when inverted.
     * @default 'circle'
     */
    polarGridShape?: "circle" | "polygon";
    /**
     * How a polar chart's values map to radius: "linear" (default), or
     * "sqrt" so a wedge's area (not its length) grows with its value, as a
     * rose's should.
     * @default 'linear'
     */
    polarRadius?: "linear" | "sqrt";
    events?: ChartEvents;
    /** @deprecated Use the root `colors`. Works until 1.0. */
    colors?: string[];
    /**
     * Enter animation (default enabled). Pass `false` to disable.
     * @default on
     */
    animation?: boolean | AnimationOptions;
    /**
     * Drag-to-zoom. Pass `'x'` / `'xy'` or a {@link ZoomOptions} object.
     * @default off
     */
    zoom?: "x" | "y" | "xy" | false | ZoomOptions;
    /**
     * Auto re-render when the container resizes.
     * @default true
     */
    reflow?: boolean;
    /**
     * Hovering a mark highlights every series' mark at the same x as well
     * (a column and the dot over it), not the hovered one alone. Cartesian
     * series only. Default `false`.
     */
    hoverTogether?: boolean;
    /**
     * Prioritize the plot on constrained charts by compacting default axis-title
     * and legend gaps, hiding data labels, and, at the smallest sizes, hiding
     * axis lines. Explicit margin options are never compacted. Default `true`;
     * pass `false` to preserve the full-size layout and every configured element.
     * @default true
     */
    autoCompact?: boolean;
    /** @deprecated Use `autoCompact`. Works until 1.0. */
    responsive?: boolean;
    /**
     * Scale every chrome font size (title, subtitle, axis labels, legend,
     * data labels, positioned texts) in proportion to the chart's own pixel
     * size, the same way `chart.width`/`chart.height` scale the geometry --
     * a chart authored (and whose font sizes were tuned) at one size still
     * reads correctly at thumbnail or full-screen scale. Default `true`,
     * including for an explicit `style.fontSize` you set on any of those;
     * pass `false` to render every font size verbatim, in real pixels,
     * regardless of the chart's own size.
     * @default true
     */
    scaleFonts?: boolean;
    /**
     * Keep the plot area clear of edge-anchored `texts` by reserving each
     * one's measured size on the side it is anchored to, instead of letting
     * it overlay the plot. The reservation is measured at the text's real
     * rendered size for *this* chart's dimensions, so it tracks
     * `scaleFonts`/`autoCompact` scaling automatically -- a card a quarter the
     * width reserves what the text actually occupies there, rather than a
     * hand-tuned `spacing` value that was right at only one size.
     *
     * A reserved side's space is added to that side's `spacing`, which stays
     * what it always was -- padding -- rather than doubling as the room a
     * text needs. `verticalAlign:
     * top`/`bottom` takes a band on that edge and wins over `align`, so a
     * corner text reads as a header or footer rather than spending a
     * full-height column on one line; `align: left`/`right` takes a side
     * column only when the text is vertically centred. A centre/centre text
     * is a deliberate overlay and never reserves. Default `false` -- every
     * text overlays the plot, as before.
     */
    autoSpaceTexts?: boolean;
    /**
     * High-volume "boost" rendering. Cartesian point, line, column and bar
     * series (bars grouped or stacked, and stacked areas) past `threshold`
     * points are drawn to a single canvas overlay instead of one SVG node
     * per point, and lines are min/max-decimated to the pixel resolution.
     * `true` forces it on; `false` disables it; the default auto-enables it past
     * the threshold. See {@link BoostOptions}.
     * @default auto
     */
    boost?: boolean | BoostOptions;
  };
  title?: TitleOptions;
  subtitle?: TitleOptions;
  /** @default {} */
  xAxis?: AxisOptions | AxisOptions[];
  /** @default {} */
  yAxis?: AxisOptions | AxisOptions[];
  /** @default enabled */
  tooltip?: TooltipOptions;
  /** @default enabled */
  legend?: LegendOptions;
  plotOptions?: PlotOptions;
  series: SeriesOptions[];
  /**
   * Colours cycled through by series without an explicit colour.
   * @default theme palette
   */
  colors?: string[];
  trellis?: TrellisOptions;
  /** Header levels, dividers, banding and field labels of nested axes and small multiples, and how panes are sized. */
  layout?: LayoutOptions;
  /** @deprecated Use `layout`. Works until 1.0. */
  canvas?: LayoutOptions;
  /**
   * With series in several panes (`series.pane`): each pane's settings, by
   * pane number — its value axis (laid over `yAxis`; its title defaults to
   * its series' names) and its share of the height.
   */
  panes?: PaneOptions[];
  /** Labels, callouts, and point highlights anchored to chart values. */
  annotations?: AnnotationOptions[];
  /** Text blocks positioned from the chart edges or centre. */
  texts?: ChartTextOptions[];
  /** Conditional option overrides matched against the rendered chart size. */
  responsive?: ResponsiveRule[];
  /** Drill-down series revealed by clicking points that reference them. */
  drilldown?: DrilldownOptions;
  /** Accessibility hints for the root SVG. */
  accessibility?: AccessibilityOptions;
  /** Opt-in runtime configuration diagnostics. `true` is shorthand for warn mode. */
  validation?: boolean | ChartValidationOptions;
  /**
   * Visual theme. A built-in name (`'light'` | `'dark'` | `'high-contrast'` |
   * `'pastel'`), or a custom object (optionally extending a built-in via `base`).
   * Explicit `colors` / `chart.backgroundColor` / axis colours still win.
   * @default 'light'
   */
  theme?: ThemeInput;
  /**
   * Month names, number separators and the built-in words ("Reset zoom",
   * "Back"): a language tag such as `'de-DE'`, which sets the names and
   * separators from the browser, or each on its own. Words stay English until
   * given in `words`.
   * @default English
   */
  locale?: LocaleInput;
  /** Wire series-level events without repeating on every series. */
  seriesEvents?: SeriesEvents;
}

/** A second line under a category label (`labels.subLabel`). */
export interface SubLabel {
  text: string;
  /** Its colour; the label's own by default. */
  color?: string;
  /** Its weight; bold (600) by default. */
  weight?: string;
  /** Its font size in px; the label's by default. */
  size?: number;
  /** With line breaks in `text`, how its lines line up with each other:
   *  centred under a bottom label by default, right up the side. */
  align?: 'left' | 'center' | 'right';
  /** Each line's own alignment, by line; unset ones take `align`. */
  aligns?: ('left' | 'center' | 'right' | null | undefined)[];
  /** Its own style: the theme's axis label font, not `labels.style` (the
   *  labels' size, colour, weight and italics don't reach it). */
  ownStyle?: boolean;
  /** The label's own text isn't drawn: these lines are the whole label,
   *  the first in its place, in its weight unless `weight` says. */
  replace?: boolean;
  /** Where the slot is too narrow for it (under 60px), a small dot in its
   *  place; pointing at either shows the whole text. Otherwise it is cut
   *  short with "…", the whole text on hover. */
  dotWhenCrowded?: boolean;
}

/** @deprecated Use `LayoutOptions`. Works until 1.0. */
export type CanvasOptions = LayoutOptions;
/** @deprecated Use `LayoutHeaderOptions`. Works until 1.0. */
export type CanvasHeaderOptions = LayoutHeaderOptions;
/** @deprecated Use `LayoutDividerOptions`. Works until 1.0. */
export type CanvasDividerOptions = LayoutDividerOptions;
/** @deprecated Use `LayoutBandOptions`. Works until 1.0. */
export type CanvasBandOptions = LayoutBandOptions;
/** @deprecated Use `LayoutFieldLabelOptions`. Works until 1.0. */
export type CanvasFieldLabelOptions = LayoutFieldLabelOptions;
/** @deprecated Use `PartEvent`. Works until 1.0. */
export type CanvasObjectEvent = PartEvent;
/** @deprecated Use `PartResizeEvent`. Works until 1.0. */
export type CanvasResizeEvent = PartResizeEvent;
/** @deprecated Use `PartKind`. Works until 1.0. */
export type CanvasObjectKind = PartKind;
