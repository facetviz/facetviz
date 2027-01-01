/**
 * Abstract base every concrete series extends.
 *
 * The {@link Chart} performs shared layout (scales, stacking, grouping) and
 * hands each series a {@link SeriesRenderContext}. A series only has to know how
 * to turn its normalised points into SVG — keeping each chart type a small,
 * self-contained, hand-maintainable module.
 */

import type { Renderer } from '../core/renderer.js';
import type { Scale } from '../core/scale.js';
import type { Rect } from '../core/axis.js';
import type { Point } from '../core/point.js';
import type { SeriesOptions, ChartType, FacetVizPointEvent } from '../core/options.js';
import { normalizePoints, pointField } from '../core/point.js';

/** A single legend entry produced by a series' custom legend provider. */
export interface LegendEntry {
  label: string;
  color: string;
  visible: boolean;
}

export interface SeriesRenderContext {
  renderer: Renderer;
  plot: Rect;
  xScale: Scale;
  yScale: Scale;
  /** Resolved base colour for this series. */
  color: string;
  /** Full palette, for per-point colouring (pie etc.). */
  colors: string[];
  inverted: boolean;
  polar: boolean;
  /** Number of side-by-side (grouped) bar/column series. */
  groupCount: number;
  /** This series' slot within a group (0-based). */
  groupIndex: number;
  /** An error bar on a column: the middle of the column at each x (as text),
   * along the category axis. */
  columnCentres?: Map<string, number>;
  /** Shared category order for stacked radial-bar rings. */
  radialCategories?: Array<number | string>;
  /** Shared angular value maximum for stacked radial bars. */
  radialValueMax?: number;
  /** This stacked radial-bar series' paint order (0 draws tracks/labels). */
  radialSeriesIndex?: number;
  /** Called by a series when a point is interacted with. */
  onPointEvent: (kind: 'click' | 'contextMenu' | 'mouseOver' | 'mouseOut', p: Point, dom: Event) => void;
  /**
   * Makes an element stand for a point: its tooltip, hover highlight, clicks,
   * mouse over and out, and its stop for the keyboard and screen readers. The
   * chart listens for them all at its root; add no listeners of your own.
   * `center` is a piece of a circle's (slice, ring, sector): a hover scale
   * grows it outward from there rather than over its neighbours. `onHover`
   * hears when the pointer or the focus comes and goes.
   */
  bindPoint: (
    el: SVGElement,
    p: Point,
    opts?: { center?: { x: number; y: number }; onHover?: (over: boolean) => void },
  ) => void;
  /**
   * `bindPoint` without the clicks and mouse over / out, for a series that
   * reports them itself with `onPointEvent`.
   *
   * Registers a hoverable region + its tooltip payload. A piece of a circle
   * (slice, ring, sector) passes the circle's centre, so a hover scale grows
   * it outward from there rather than over its neighbours.
   */
  registerHover: (el: SVGElement, p: Point, opts?: { center?: { x: number; y: number } }) => void;
  /**
   * True when `chart.autoCompact` (default on) has decided this render is too
   * small for data-style labels -- the same signal that clears a cartesian
   * or pie series' own `dataLabels.enabled` for the render (see `Chart`'s
   * `suppressDataLabels`/`applyResponsiveOverrides`). A series whose value
   * labels aren't gated by a `dataLabels` option of their own (heatmap,
   * sunburst, radialbar) should fold this into their own room-to-fit check,
   * so they decline at the same chart size a data-label-driven series would.
   */
  suppressDataLabels: boolean;
  /** The theme's background colour: separators between touching pieces
   * (slices, rings, tiles, stages) are drawn in it, so they read in dark
   * mode too. */
  background?: string;
}

/**
 * A mark drawn on the canvas rather than as an SVG element, for hover: its
 * point, an anchor (where the hover ring goes), and for a bar the rectangle
 * the pointer has to be in.
 */
export interface CanvasHit {
  point: Point;
  x: number;
  y: number;
  rect?: { x: number; y: number; width: number; height: number };
}

/** Metadata used by the chart's layout engine. */
export interface SeriesCapabilities {
  /** Participates in categorical grouping (side-by-side bars). */
  grouped: boolean;
  /** Draws on a cartesian plane (has x/y axes). */
  cartesian: boolean;
  /** Can be stacked. */
  stackable: boolean;
  /** Legend lists this series' points/slices (pie, donut, radialbar, funnel). */
  pointLegend?: boolean;
}

/**
 * A chart's category and value directions: x and y, or, when it is inverted
 * (horizontal), y and x. `at` and `box` turn pixels along the two into a
 * point and a rectangle.
 */
export function orient(ctx: Pick<SeriesRenderContext, 'xScale' | 'yScale' | 'inverted'>) {
  const { xScale, yScale, inverted } = ctx;
  return {
    catScale: inverted ? yScale : xScale,
    valScale: inverted ? xScale : yScale,
    at: (cat: number, val: number) => (inverted ? { x: val, y: cat } : { x: cat, y: val }),
    box: (cat: number, catSize: number, v0: number, v1: number, minSize = 0) => {
      const val = Math.min(v0, v1);
      const size = Math.max(minSize, Math.abs(v1 - v0));
      return inverted
        ? { x: val, y: cat, width: size, height: catSize }
        : { x: cat, y: val, width: catSize, height: size };
    },
  };
}


export abstract class BaseSeries {
  readonly type: ChartType;
  readonly name: string;
  readonly options: SeriesOptions;
  points: Point[];
  visible: boolean;
  /** Assigned by the chart. */
  index = 0;
  color = '#000';
  /**
   * Point indices hidden via the legend (used by point-legend charts such as
   * pie / donut / radial bar). Rendering skips these points.
   */
  hiddenPoints = new Set<number>();

  constructor(options: SeriesOptions, categories?: string[]) {
    this.options = options;
    this.type = options.type ?? 'line';
    this.name = options.name ?? 'Series';
    this.visible = options.visible !== false;
    this.points = normalizePoints(options.data, categories);
  }

  /** Points that should actually be drawn (respects per-point hiding). */
  protected visiblePoints(): Point[] {
    if (this.hiddenPoints.size === 0) return this.points;
    return this.points.filter((p) => !this.hiddenPoints.has(p.index));
  }

  abstract capabilities(): SeriesCapabilities;

  /** The whole a point's percentage is of, as the series draws it: every
   * point's y, unless the series says otherwise. */
  percentTotal(): number {
    return this.points.reduce((sum, pt) => sum + (pt.y ?? 0), 0);
  }

  /** Whether it draws something with no points (a map's outlines). */
  drawsWithoutPoints(): boolean {
    return false;
  }

  /**
   * True when this series hides each data label that doesn't fit its own
   * mark, so the chart's small-plot label gate can leave it alone.
   */
  fitsLabelsPerSegment(): boolean {
    return false;
  }

  /**
   * The [min, max] value range this series contributes to the value axis,
   * given whether it is stacked (stack totals are precomputed on points).
   */
  valueExtent(): [number, number] {
    let min = Infinity;
    let max = -Infinity;
    for (const p of this.points) {
      for (const v of this.pointValues(p)) {
        if (v === undefined) continue;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    if (min === Infinity) return [0, 1];
    return [min, max];
  }

  /**
   * The values' extent without any baseline the marks grow from (a column's
   * zero): for an axis told not to reach zero. Most series have none.
   */
  dataExtent(): [number, number] {
    return this.valueExtent();
  }

  /** Where the marks begin and end along a numeric x-axis, when that is
   * further than their points' x: a histogram's outer bars. */
  xEdges?(): number[];

  /**
   * Like {@link valueExtent} but only over strictly positive values, for a
   * logarithmic value axis (where a column's zero baseline has no position).
   * Returns undefined when the series has no positive values.
   */
  positiveValueExtent(): [number, number] | undefined {
    let min = Infinity;
    let max = -Infinity;
    for (const p of this.points) {
      for (const v of this.pointValues(p)) {
        if (v === undefined || !(v > 0)) continue;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    return min === Infinity ? undefined : [min, max];
  }

  /** Values a point contributes to the value axis. Overridden by range/box. */
  protected pointValues(p: Point): Array<number | undefined> {
    if (p.stackHigh !== undefined) return [p.stackLow, p.stackHigh];
    return [p.y];
  }

  /** Called before the axes are scaled, with every series drawn beside this
   * one, for what depends on them (a bump chart's ranks). */
  prepare?(visible: BaseSeries[]): void;

  abstract render(ctx: SeriesRenderContext): void;

  /**
   * Draw on the chart's canvas instead of in SVG, for series with thousands
   * of points; returns the marks for hover. Null (the default) when the
   * series can't, or can't look the same there: it's drawn in SVG.
   */
  renderCanvas(_ctx: SeriesRenderContext, _c: CanvasRenderingContext2D): CanvasHit[] | null {
    return null;
  }

  /**
   * Optional custom legend items (e.g. a multi-level pie whose legend lists the
   * inner-dimension groups rather than every raw point). Return `undefined` to
   * fall back to the default point/series legend.
   */
  legendItems?(colors: string[]): LegendEntry[] | undefined;

  /** Handle a click on a custom legend item (paired with {@link legendItems}). */
  onLegendToggle?(index: number): void;

  /**
   * Return a shallow clone of this series containing only the points whose
   * option fields match every entry in `filters` (ignoring empty keys / values).
   * Used by the trellis engine to split a series across small-multiple panels.
   */
  filterByDimensions(filters: Record<string, unknown>): BaseSeries {
    const active = Object.entries(filters).filter(
      ([k, v]) => k !== '' && v !== undefined,
    );
    if (!active.length) return this;
    const clone: BaseSeries = Object.create(Object.getPrototypeOf(this));
    Object.assign(clone, this);
    clone.points = this.points.filter((p) =>
      active.every(([k, v]) => String(pointField(p.options, k)) === String(v)),
    );
    return clone;
  }

  /** Return a shallow clone of this series with a replaced point set. */
  withPoints(points: Point[]): BaseSeries {
    const clone: BaseSeries = Object.create(Object.getPrototypeOf(this));
    Object.assign(clone, this);
    clone.points = points;
    return clone;
  }

  /**
   * Return a shallow clone of this series with `patch` merged into its
   * options — used to temporarily suppress data labels on a shrunk container
   * without mutating the caller's original config.
   */
  withOptions(patch: Partial<SeriesOptions>): BaseSeries {
    const clone: BaseSeries = Object.create(Object.getPrototypeOf(this));
    Object.assign(clone, this, { options: { ...this.options, ...patch } });
    return clone;
  }

  /** Build the event payload for a point. */
  protected event(kind: FacetVizPointEvent["type"], p: Point, dom?: Event): FacetVizPointEvent {
    return {
      type: kind,
      seriesName: this.name,
      seriesIndex: this.index,
      pointIndex: p.index,
      x: p.x,
      y: p.y,
      point: p.options,
      domEvent: dom,
    };
  }
}
