/**
 * Bump chart: one line per series, at its rank among them at each x. The data
 * are the values to rank, largest first; the value axis counts ranks down
 * from 1 (see `TYPE_DEFAULTS` in chart-options.ts).
 */

import { LineSeries } from './line.js';
import type { BaseSeries, SeriesCapabilities } from './base.js';
import type { SeriesOptions } from '../core/options.js';
import type { Point } from '../core/point.js';
import type { Pt } from './paths.js';

/** Bump's series-level fields. */
export interface BumpSeriesOptions {
  /**
   * Bump: which value ranks first, the largest (`desc`) or the smallest
   * (`asc`, as for race times, or data that are ranks already).
   * @default 'desc'
   */
  rankOrder?: 'asc' | 'desc';
}

export class BumpSeries extends LineSeries {
  /** As `inverted` in the draw under way: ranks run across. */
  private across = false;

  constructor(options: SeriesOptions, categories?: string[]) {
    super({ lineWidth: 3, ...options, marker: { enabled: true, radius: 6, ...options.marker } }, categories);
  }

  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: true, stackable: false };
  }

  override prepare(visible: BaseSeries[]): void {
    const others = visible.filter((s) => s.type === this.type);
    const sign = this.options.rankOrder === 'asc' ? 1 : -1;
    const at = others.map((s) => new Map(s.points.map((p) => [String(p.x), p.y])));
    const own = others.indexOf(this);
    for (const p of this.points) {
      const y = p.y;
      // Equal values rank in the order of the series.
      p.rank = y === undefined ? undefined : 1 + at.filter((values, i) => {
        const other = values.get(String(p.x));
        return i !== own && other !== undefined && (other === y ? i < own : (other - y) * sign < 0);
      }).length;
    }
  }

  protected override plotted(p: Point): number | undefined {
    return p.rank;
  }

  protected override pointValues(p: Point): Array<number | undefined> {
    return [p.rank];
  }

  /** Half a place clear of the first and last. */
  override valueExtent(): [number, number] {
    const [first, last] = super.valueExtent();
    return [first - 0.5, last + 0.5];
  }

  override render(ctx: Parameters<LineSeries['render']>[0]): void {
    this.across = ctx.inverted;
    super.render(ctx);
  }

  /** Level at each rank, easing from one to the next between them. */
  protected override buildPath(pts: Pt[]): string {
    return pts.map(({ x, y }, i) => {
      if (!i) return `M ${x} ${y}`;
      const from = pts[i - 1];
      return this.across
        ? `C ${from.x} ${(from.y + y) / 2} ${x} ${(from.y + y) / 2} ${x} ${y}`
        : `C ${(from.x + x) / 2} ${from.y} ${(from.x + x) / 2} ${y} ${x} ${y}`;
    }).join(' ');
  }
}
