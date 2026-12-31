/**
 * Candlestick (OHLC) series. Each point supplies `open`, `high`, `low`, `close`
 * (via point options). A thin wick spans low→high; the body spans open→close and
 * is coloured green when the period closed up, red when it closed down.
 */

import { BaseSeries, SeriesCapabilities, SeriesRenderContext, orient } from './base.js';
import type { Point } from '../core/point.js';

const UP = '#26a69a';
const DOWN = '#ef5350';

/** Candlestick's point-level fields — OHLC (`low`/`high` are the shared range pair). */
export interface CandlestickPointOptions {
  open?: number;
  close?: number;
}

export class CandlestickSeries extends BaseSeries {
  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: true, stackable: false };
  }

  protected override pointValues(p: Point): Array<number | undefined> {
    const o = p.options;
    return [o.low as number, o.high as number];
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer } = ctx;
    const { catScale, valScale, at, box } = orient(ctx);
    const g = renderer.group({ class: `facet-series facet-candlestick ${this.name}` }, renderer.root);
    const bodyW = Math.min(catScale.bandwidth() * 0.6, 18);

    for (const p of this.points) {
      const o = p.options;
      const open = o.open!, close = o.close!, high = o.high!, low = o.low!;
      if ([open, close, high, low].some((v) => typeof v !== 'number')) continue;
      const cx = catScale.scale(p.x);
      const up = close >= open;
      const color = p.color ?? (up ? UP : DOWN);

      const cell = renderer.group({ class: 'facet-point' }, g);
      // Wick.
      const top = at(cx, valScale.scale(high)), bottom = at(cx, valScale.scale(low));
      renderer.create('line', {
        x1: top.x, y1: top.y, x2: bottom.x, y2: bottom.y, stroke: color, 'stroke-width': 1,
      }, cell);
      // Body.
      renderer.create('rect', {
        ...box(cx - bodyW / 2, bodyW, valScale.scale(open), valScale.scale(close), 1), fill: color, stroke: color,
      }, cell);

      ctx.registerHover(cell, p);
      cell.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
      cell.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
      cell.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));
    }
  }
}
