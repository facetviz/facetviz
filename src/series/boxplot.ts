/**
 * Boxplot series. Each point carries a five-number summary
 * (min, q1, median, q3, max) — provided directly or computed from a raw array
 * via {@link computeBoxStats}.
 *
 * Orientation follows the chart: vertical by default (category on x, value on y)
 * or horizontal when `chart.inverted` is set. Multiple boxplot series group
 * side-by-side within each category band.
 *
 * Rendered with a dual-colour interquartile box: the lower half
 * (q1→median) and upper half (median→q3) use two shades of the series colour so
 * the median split reads clearly.
 */

import { BaseSeries, SeriesCapabilities, SeriesRenderContext } from './base.js';
import { CategoryScale, Scale } from '../core/scale.js';
import { shade } from '../core/colors.js';
import { THEME } from '../core/theme.js';
import { drawMarker } from './marker.js';
import type { Point } from '../core/point.js';
import type { MarkerOptions } from '../core/options.js';

/** Set `lower`/`upper` to two distinct hues for a split-colour box, or leave
 *  unset for two shades of the series colour. */
export interface BoxColors {
  lower?: string;
  upper?: string;
  median?: string;
  whisker?: string;
  border?: string;
}

/** Boxplot's point-level fields — the five-number summary plus outliers. */
export interface BoxplotPointOptions {
  min?: number;
  q1?: number;
  median?: number;
  q3?: number;
  max?: number;
  /** Outlier values, drawn as markers beyond the whiskers instead of folded
   *  into `min`/`max`. Positioned at this box's own centre, so a grouped
   *  boxplot keeps each series' outliers over its own box rather than the
   *  shared category centre. */
  outliers?: number[];
  /** How many outliers there are, for the screen-reader label, when
   *  `outliers` holds only some of them. */
  outlierCount?: number;
  /** Per-point override of the series' (or `plotOptions.boxplot`'s) `boxColors`. */
  boxColors?: BoxColors;
  /** Per-point override of the series' (or `plotOptions.boxplot`'s) `outlierMarker`. */
  outlierMarker?: MarkerOptions;
}

/**
 * Boxplot's series-level fields. Resolution order for any given box is:
 * point option → series option → `plotOptions.boxplot`/`plotOptions.series`
 * → built-in default — the last three are already folded into `this.options`
 * by the time a series renders (see `resolveChartOptions`), so render() only
 * has to choose between the point's own value and `this.options`'.
 */
export interface BoxplotSeriesOptions {
  boxColors?: BoxColors;
  /**
   * Outlier marker styling — see point-level `outliers`. Defaults to a
   *  small hollow circle (background-coloured fill, `boxColors.border`
   *  stroke).
   * @default hollow circle
   */
  outlierMarker?: MarkerOptions;
}

export class BoxplotSeries extends BaseSeries {
  override capabilities(): SeriesCapabilities {
    return { grouped: true, cartesian: true, stackable: false };
  }

  protected override pointValues(p: Point): Array<number | undefined> {
    if (!p.box) return [p.low, p.high];
    // Outliers can sit well beyond the whiskers — include them so the value
    // axis auto-scales to fit every marker, not just the five-number summary.
    return [p.box.min, p.box.max, ...(p.box.outliers ?? [])];
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer, groupCount, groupIndex, inverted } = ctx;
    // Category axis / value axis swap when the chart is inverted (horizontal).
    const catScale = (inverted ? ctx.yScale : ctx.xScale) as CategoryScale;
    const valScale: Scale = inverted ? ctx.xScale : ctx.yScale;
    const layer = renderer.group({ class: `facet-series facet-boxplot ${this.name}` }, renderer.root);

    const band = catScale.bandwidth();
    const subWidth = band / groupCount;
    const boxWidth = subWidth * 0.7;
    const half = boxWidth / 2;
    const v = (val: number) => valScale.scale(val);

    for (const p of this.points) {
      const box = p.box;
      if (!box) continue;
      const base = p.color ?? this.color;
      // Dual colour: point override > series option (itself already resolved
      // against plotOptions) > two shades of the series colour by default.
      const bc: BoxColors = { ...this.options.boxColors, ...p.options.boxColors };
      const upperFill = bc.upper ?? shade(base, 0.15);
      const lowerFill = bc.lower ?? shade(base, 0.5);
      // The series' `opacity` fades the box's fill, as a column's.
      const opacity = this.options.opacity;
      const fillOpacity = typeof opacity === 'number' && Number.isFinite(opacity) && opacity < 1 ? { 'fill-opacity': Math.max(0, opacity) } : {};
      const stroke = bc.border ?? this.options.borderColor ?? shade(base, -0.25);
      const boxLine = this.options.borderWidth ?? 1;
      const whisker = bc.whisker ?? stroke;
      const medianColor = bc.median ?? stroke;

      const c = catScale.scale(p.x) - band / 2 + (groupIndex + 0.5) * subWidth; // centre along category axis
      const lo = c - half;

      // Orientation helpers: a line along the value axis, a perpendicular cap,
      // a box rect between two values, and the median line.
      const valLine = (a: number, b: number) => inverted
        ? { x1: v(a), y1: c, x2: v(b), y2: c }
        : { x1: c, y1: v(a), x2: c, y2: v(b) };
      const cap = (val: number, len: number) => inverted
        ? { x1: v(val), y1: c - len, x2: v(val), y2: c + len }
        : { x1: c - len, y1: v(val), x2: c + len, y2: v(val) };
      const boxRect = (a: number, b: number) => {
        const va = v(a), vb = v(b);
        return inverted
          ? { x: Math.min(va, vb), y: lo, width: Math.max(1, Math.abs(vb - va)), height: boxWidth }
          : { x: lo, y: Math.min(va, vb), width: boxWidth, height: Math.max(1, Math.abs(vb - va)) };
      };
      const medLine = () => inverted
        ? { x1: v(box.median), y1: lo, x2: v(box.median), y2: lo + boxWidth }
        : { x1: lo, y1: v(box.median), x2: lo + boxWidth, y2: v(box.median) };

      const g = renderer.group({ class: 'facet-point' }, layer);

      // Whiskers + end caps.
      renderer.create('line', { ...valLine(box.min, box.q1), stroke: whisker, 'stroke-width': 1 }, g);
      renderer.create('line', { ...valLine(box.q3, box.max), stroke: whisker, 'stroke-width': 1 }, g);
      renderer.create('line', { ...cap(box.min, half * 0.7), stroke: whisker }, g);
      renderer.create('line', { ...cap(box.max, half * 0.7), stroke: whisker }, g);

      // Interquartile box split at the median into two shades.
      renderer.create('rect', { ...boxRect(box.median, box.q3), fill: upperFill, ...fillOpacity, ...(boxLine > 0 ? { stroke, 'stroke-width': boxLine } : {}) }, g);
      renderer.create('rect', { ...boxRect(box.q1, box.median), fill: lowerFill, ...fillOpacity, ...(boxLine > 0 ? { stroke, 'stroke-width': boxLine } : {}) }, g);

      // Median line.
      renderer.create('line', { ...medLine(), stroke: medianColor, 'stroke-width': 2 }, g);

      // Outliers — drawn at this box's own centre `c` (already offset for
      // groupIndex within the category band), so a grouped boxplot keeps
      // each series' outliers stacked above/below its own box instead of
      // drifting to the shared category centre.
      const om: MarkerOptions = { ...this.options.outlierMarker, ...p.options.outlierMarker };
      const outlierR = om.radius ?? Math.min(4, half * 0.5);
      if (om.enabled !== false) {
        for (const val of box.outliers ?? []) {
          const pos = v(val);
          const oc = inverted ? { x: pos, y: c } : { x: c, y: pos };
          drawMarker(renderer, g, oc.x, oc.y, {
            symbol: om.symbol ?? 'circle',
            radius: outlierR,
            fill: om.fillColor ?? THEME.backgroundColor,
            stroke: om.lineColor ?? stroke,
            strokeWidth: om.lineWidth ?? 1.5,
            width: om.width,
            height: om.height,
          });
        }
      }

      ctx.registerHover(g, p);
      g.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
      g.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
      g.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));
    }
  }
}

/** Compute a five-number summary from raw values (linear interpolation). */
export function computeBoxStats(values: number[]): {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
} {
  const s = [...values].sort((a, b) => a - b);
  const q = (p: number) => {
    const idx = p * (s.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    return s[lo] + (s[hi] - s[lo]) * (idx - lo);
  };
  return { min: s[0], q1: q(0.25), median: q(0.5), q3: q(0.75), max: s[s.length - 1] };
}
