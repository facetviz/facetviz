/**
 * Tick series: a short line at each point's value, the same width a column
 * would occupy in its category slot -- a bar chart with the fill removed,
 * leaving just the mark. Grouped side-by-side per category like column/bar,
 * but never anchored to a zero baseline (there's no fill whose truncation
 * would mislead), so it reads like a dot plot rather than a bar chart.
 */

import { BaseSeries, SeriesCapabilities, SeriesRenderContext } from './base.js';
import { CategoryScale, Scale } from '../core/scale.js';
import type { Point } from '../core/point.js';
import { drawDataLabel, labelEnds, labelString, LabelEnds, LabelPlacement, pointLabelOptions } from './data-label.js';
import { FONT_SCALE_STATE } from '../core/theme.js';

export class TickSeries extends BaseSeries {
  private labelEnds: LabelEnds | undefined;

  override capabilities(): SeriesCapabilities {
    return { grouped: true, cartesian: true, stackable: false };
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer, groupCount, groupIndex, inverted } = ctx;
    const catScale = (inverted ? ctx.yScale : ctx.xScale) as CategoryScale;
    const valScale: Scale = inverted ? ctx.xScale : ctx.yScale;
    const g = renderer.group(
      { class: `facet-series facet-tick ${this.name}` },
      renderer.root,
    );

    // Category gap narrows the slot as it does a bar's.
    const pad = this.options.groupPadding;
    const band =
      pad != null && typeof catScale.fullStep === 'function'
        ? Math.abs(catScale.fullStep()) * (1 - Math.min(0.95, Math.max(0, pad)))
        : catScale.bandwidth();
    const subWidth = band / groupCount;
    const maxWidth = Math.max(1, subWidth * 0.9); // leave a little gap between ticks
    const thickness = this.options.lineWidth ?? 4;
    const opacity = this.options.opacity;
    this.labelEnds = labelEnds(this.points);

    for (const p of this.points) {
      if (p.y === undefined) continue;
      const share = (p.options.columnShare as number | undefined) ?? this.options.columnShare;
      const explicit = p.options.columnWidth ?? this.options.columnWidth ?? this.options.size;
      // A share of the slot, or a fixed width that never outgrows the slot
      // (it would cross into the next category).
      const width =
        share != null && explicit == null
          ? Math.max(1, subWidth * Math.min(1, Math.max(0, share)))
          : explicit != null
            ? Math.min(explicit * FONT_SCALE_STATE.scale, Math.max(1, subWidth))
            : maxWidth;

      const center = catScale.scale(p.x);
      // Same packed-centering as column: keeps grouped ticks flush together
      // around the category centre instead of spread across fixed-width slots.
      const gap = subWidth - maxWidth;
      const groupWidth = groupCount * width + (groupCount - 1) * gap;
      const start = center - groupWidth / 2 + groupIndex * (width + gap);
      const v = valScale.scale(p.y);
      const color = p.color ?? this.color;

      const coords = inverted
        ? { x1: v, y1: start, x2: v, y2: start + width }
        : { x1: start, y1: v, x2: start + width, y2: v };

      const el = renderer.create(
        'line',
        {
          ...coords,
          stroke: color,
          'stroke-width': thickness,
          ...(opacity != null && opacity < 1 ? { 'stroke-opacity': Math.max(0, opacity) } : {}),
          class: 'facet-point',
        },
        g,
      );
      ctx.registerHover(el, p);
      el.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
      el.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
      el.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));

      this.drawLabel(ctx, p, start, width, v, inverted);
    }
  }

  private drawLabel(
    ctx: SeriesRenderContext,
    p: Point,
    start: number,
    width: number,
    v: number,
    inverted: boolean,
  ): void {
    const labelCtx = {
      x: p.x,
      y: p.y,
      point: p.options,
      series: this.name,
      name: p.name ?? p.x,
      index: p.index,
      color: p.color ?? this.color,
    };
    // A point's own label settings (`pointOf`, first / last) over the series'.
    const dl = pointLabelOptions(this.options.dataLabels, labelCtx, this.labelEnds ?? labelEnds(this.points));
    if (!dl) return;
    const text = labelString(dl, labelCtx);
    const mid = start + width / 2;
    const gap = 10 + (dl.distance ?? 0);
    const negative = (p.y ?? 0) < 0;
    let place: LabelPlacement;
    if (this.options.labelAtEnd) {
      // Past the tick's end along the category axis: above a sideways tick,
      // beside an upright one, clear of a bar's label at its side.
      place = inverted
        ? { x: v, y: start - 3 - (dl.distance ?? 0), anchor: 'middle' }
        : { x: start + width + 3 + (dl.distance ?? 0), y: v + 4, anchor: 'start' };
    } else if (inverted) {
      place = negative
        ? { x: v - gap, y: mid + 4, anchor: 'end' }
        : { x: v + gap, y: mid + 4, anchor: 'start' };
    } else {
      place = negative
        ? { x: mid, y: v + gap + 4, anchor: 'middle', side: 'down' }
        : { x: mid, y: v - gap, anchor: 'middle' };
    }
    drawDataLabel(ctx.renderer, ctx.renderer.root, text, place, dl);
  }
}
