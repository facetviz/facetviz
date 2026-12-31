/**
 * Waterfall series. Each point is a delta added to a running total, drawn as a
 * floating bar from the previous cumulative to the new one. Points flagged
 * `isSum` / `isIntermediateSum` draw an absolute bar from zero to the running
 * total; `isTotal` sets the running total to the point's own `y` (an opening
 * balance, or a known total part-way). Rises, falls and totals are coloured
 * distinctly (`upColor`, `downColor`, `sumColor`), with connector lines.
 * Data labels show each step's change (a sum's running total): `outside`
 * (default) beyond the bar's moving end, `inside`, `center` or `base`.
 */

import { BaseSeries, SeriesCapabilities, SeriesRenderContext, orient } from './base.js';
import { CategoryScale } from '../core/scale.js';
import { drawDataLabel, labelString, pointLabelOptions, type LabelEnds, type LabelPlacement } from './data-label.js';
import type { LabelContext } from '../core/options.js';

/** Waterfall's point-level fields. */
export interface WaterfallPointOptions {
  /** Treat this point as a (running) sum instead of a delta — draws an
   *  absolute bar from zero to the running total. */
  isSum?: boolean;
  isIntermediateSum?: boolean;
  /** An absolute total: the running total becomes this point's `y`, drawn
   *  from zero like a sum. Use it for a starting value, e.g.
   *  `[{ y: 233, isTotal: true }, -29.8, -6.1, { isSum: true }]`. */
  isTotal?: boolean;
  /** Counted in the running total but not drawn: its slot is left empty
   *  (a step hidden on the chart, still part of the whole). */
  hidden?: boolean;
}

/** Waterfall's series-level fields. */
export interface WaterfallSeriesOptions {
  /** Rises. Default `'#26a69a'`. */
  upColor?: string;
  /** Falls. Default `'#ef5350'`. */
  downColor?: string;
  /** Sums and totals. Default `'#4472c4'`. */
  sumColor?: string;
}

const DEFAULT_COLORS = { up: '#26a69a', down: '#ef5350', sum: '#4472c4' };

export class WaterfallSeries extends BaseSeries {
  private get colors() {
    const o = this.options as WaterfallSeriesOptions;
    return { up: o.upColor ?? DEFAULT_COLORS.up, down: o.downColor ?? DEFAULT_COLORS.down, sum: o.sumColor ?? DEFAULT_COLORS.sum };
  }

  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: true, stackable: false };
  }

  /** Cumulative extent so the value axis fits every floating bar. */
  override valueExtent(): [number, number] {
    let cum = 0, min = 0, max = 0;
    for (const p of this.points) {
      if (p.options.isTotal) {
        cum = p.y ?? 0;
        min = Math.min(min, cum); max = Math.max(max, cum);
      } else if (p.options.isSum || p.options.isIntermediateSum) {
        min = Math.min(min, cum); max = Math.max(max, cum);
      } else {
        const prev = cum; cum += p.y ?? 0;
        min = Math.min(min, prev, cum); max = Math.max(max, prev, cum);
      }
    }
    return [min, max];
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer, inverted } = ctx;
    const { catScale: cats, valScale, at, box } = orient(ctx);
    const catScale = cats as CategoryScale;
    const g = renderer.group({ class: `facet-series facet-waterfall ${this.name}` }, renderer.root);
    const band = catScale.bandwidth();
    const barW = band * 0.6;
    // Each bar's own label settings (`pointOf`, `first` / `last`), over the
    // series'; the ends are the first and last bars, totals too.
    const ends: LabelEnds = { first: this.points[0]?.index ?? -1, last: this.points[this.points.length - 1]?.index ?? -1 };

    let cum = 0;
    // Where the previous bar ends, along the categories and the values.
    let prevCat: number | null = null;
    let prevVal = valScale.scale(0);

    const colors = this.colors;
    for (const p of this.points) {
      if (p.options.isTotal) cum = p.y ?? 0;
      const isSum = !!(p.options.isSum || p.options.isIntermediateSum || p.options.isTotal);
      const from = isSum ? 0 : cum;
      const to = isSum ? cum : cum + (p.y ?? 0);
      if (!isSum) cum = to;

      // By its place, not its name: a step may be named like the total.
      const cx = catScale.scaleIndex(p.index);
      const x0 = cx - barW / 2;
      const vHigh = valScale.scale(Math.max(from, to));
      const vLow = valScale.scale(Math.min(from, to));
      const color = p.color ?? (isSum ? colors.sum : to >= from ? colors.up : colors.down);

      // Connector from the previous bar's end level.
      if (prevCat !== null) {
        const a = at(prevCat, prevVal), b = at(x0, prevVal);
        renderer.create('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#b0b0b0', 'stroke-width': 1, 'stroke-dasharray': '2 2' }, g);
      }

      // A hidden step, or one with no value: the connector goes on through
      // its empty slot.
      if (p.options.hidden || (!isSum && p.y == null)) {
        prevCat = x0 + barW;
        prevVal = valScale.scale(to);
        continue;
      }

      const el = renderer.create('rect', {
        ...box(x0, barW, vHigh, vLow, 1),
        fill: color, class: 'facet-point',
      }, g);
      ctx.registerHover(el, p);
      el.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
      el.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
      el.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));

      const value = isSum ? cum : (p.y ?? 0);
      const labelCtx: LabelContext = {
        x: p.x, y: value, point: p.options, series: this.name,
        name: p.name ?? p.x, index: p.index, color,
      };
      const dl = ctx.suppressDataLabels ? null : pointLabelOptions(this.options.dataLabels, labelCtx, ends);
      if (dl) {
        const text = labelString(dl, labelCtx);
        // Falls hang below their bar; rises and sums sit on top.
        const down = to < from;
        const d = dl.distance ?? 0;
        const pos = dl.position ?? 'outside';
        let place: LabelPlacement;
        if (inverted) {
          // Along the bar: past its moving end, or inside either end.
          const [end, start] = down ? [vLow, vHigh] : [vHigh, vLow];
          const out = (down ? -1 : 1) * (valScale.scale(1) < valScale.scale(0) ? -1 : 1);
          const beside = (x: number, way: number): LabelPlacement =>
            ({ x: x + way * (4 + d), y: cx, anchor: way > 0 ? 'start' : 'end', verticalAlign: 'middle' });
          place = pos === 'center' ? { x: (vHigh + vLow) / 2, y: cx, anchor: 'middle', verticalAlign: 'middle' }
            : pos === 'inside' ? beside(end, -out)
            : pos === 'base' ? beside(start, out)
            : beside(end, out);
        } else if (pos === 'center') place = { x: cx, y: (vHigh + vLow) / 2, anchor: 'middle', verticalAlign: 'middle' };
        else if (pos === 'inside') place = down ? { x: cx, y: vLow - 5 - d, anchor: 'middle' } : { x: cx, y: vHigh + 12 + d, anchor: 'middle', side: 'down' };
        else if (pos === 'base') place = down ? { x: cx, y: vHigh + 12 + d, anchor: 'middle', side: 'down' } : { x: cx, y: vLow - 5 - d, anchor: 'middle' };
        else place = down ? { x: cx, y: vLow + 4 + d, anchor: 'middle', verticalAlign: 'hanging' } : { x: cx, y: vHigh - 4 - d, anchor: 'middle' };
        drawDataLabel(renderer, g, text, place, dl, labelCtx);
      }

      prevCat = x0 + barW;
      prevVal = valScale.scale(to);
    }
  }
}
