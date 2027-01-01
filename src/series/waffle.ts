/**
 * Waffle chart: shares of a whole as a grid of squares, each worth the same.
 * Squares are given out by the largest remainder, so they always add up, and
 * fill rows from the bottom left.
 */

import { BaseSeries, SeriesCapabilities, SeriesRenderContext } from './base.js';
import { alpha, paletteColor } from '../core/colors.js';
import { THEME } from '../core/theme.js';

/** Waffle's series-level fields. */
export interface WaffleSeriesOptions {
  waffle?: {
    /** @default 10 */
    rows?: number;
    /** @default 10 */
    columns?: number;
    /**
     * Space between squares, px.
     * @default 2
     */
    gap?: number;
    /**
     * What the whole grid stands for. Past the sum of the values, the
     * squares left over are drawn empty.
     * @default the sum of the values
     */
    total?: number;
  };
}

const whole = (n: number | undefined) => Math.min(100, Math.max(1, Math.round(n ?? 10) || 10));

/** How many of `cells` squares each value gets, of `total`. */
export function shareSquares(values: number[], cells: number, total: number): number[] {
  const exact = values.map((v) => (total > 0 ? (v / total) * cells : 0));
  const counts = exact.map(Math.floor);
  const given = Math.round(exact.reduce((a, b) => a + b, 0));
  const order = exact.map((v, i) => [v - counts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let left = given - counts.reduce((a, b) => a + b, 0), k = 0; left > 0; left--, k++) counts[order[k][1]]++;
  return counts;
}

export class WaffleSeries extends BaseSeries {
  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: false, stackable: false, pointLegend: true };
  }

  override percentTotal(): number {
    const sum = this.visiblePoints().reduce((total, p) => total + Math.max(0, p.y ?? 0), 0);
    return Math.max(sum, this.options.waffle?.total ?? 0);
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer, plot, colors } = ctx;
    const g = renderer.group({ class: `facet-series facet-waffle ${this.name}` }, renderer.root);
    const options = this.options.waffle ?? {};
    const rows = whole(options.rows);
    const columns = whole(options.columns);
    const pitch = Math.min(plot.width / columns, plot.height / rows);
    const side = pitch - Math.min(Math.max(0, options.gap ?? 2), pitch * 0.6);
    const left = plot.x + (plot.width - pitch * columns) / 2;
    const bottom = plot.y + (plot.height + pitch * rows) / 2;
    /** Squares `from` up to `to`, as one shape. */
    const squares = (from: number, to: number) => {
      let d = '';
      for (let i = from; i < to; i++) {
        const x = left + (i % columns) * pitch + (pitch - side) / 2;
        const y = bottom - (Math.floor(i / columns) + 1) * pitch + (pitch - side) / 2;
        d += `M ${x} ${y} h ${side} v ${side} h ${-side} Z `;
      }
      return d.trim();
    };

    const points = this.visiblePoints();
    const counts = shareSquares(points.map((p) => Math.max(0, p.y ?? 0)), rows * columns, this.percentTotal());
    let at = 0;
    points.forEach((p, i) => {
      if (!counts[i]) return;
      const el = renderer.create('path', {
        d: squares(at, at += counts[i]),
        fill: p.color ?? paletteColor(colors, this.points.indexOf(p)),
        'fill-opacity': this.options.fillOpacity,
        class: 'facet-point',
      }, g);
      ctx.bindPoint(el, p);
    });
    if (at < rows * columns)
      renderer.create('path', { d: squares(at, rows * columns), fill: alpha(THEME.legend.hiddenColor, 0.35), class: 'facet-waffle-rest' }, g);
  }
}
