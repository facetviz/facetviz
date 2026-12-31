/**
 * Range series: `arearange` and `areasplinerange`.
 *
 * Each point carries a `low`/`high` pair and the series fills the band between
 * them — the canonical "range chart" (e.g. daily temperature min/max). The
 * upper and lower boundaries are stroked, and markers are drawn at both ends
 * by default (marking the exact low/high) — set `marker: { enabled: false }`
 * to hide them; every point stays hoverable either way via an invisible hit
 * target when markers are off.
 */

import { BaseSeries, SeriesCapabilities, SeriesRenderContext, orient } from './base.js';
import type { Point } from '../core/point.js';
import { linePath, splinePath, Pt } from './paths.js';
import { alpha } from '../core/colors.js';
import { drawMarker } from './marker.js';

export class RangeSeries extends BaseSeries {
  private smooth(): boolean {
    return this.type === 'areasplinerange';
  }

  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: true, stackable: false };
  }

  protected override pointValues(p: Point): Array<number | undefined> {
    return [p.low, p.high];
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer } = ctx;
    const { catScale, valScale, at } = orient(ctx);
    const g = renderer.group({ class: `facet-series facet-arearange ${this.name}` }, renderer.root);

    const top: Pt[] = [];
    const bottom: Pt[] = [];
    const drawn: Point[] = [];
    for (const p of this.points) {
      if (p.low === undefined || p.high === undefined) continue;
      const cat = catScale.scale(p.x);
      top.push(at(cat, valScale.scale(p.high)));
      bottom.push(at(cat, valScale.scale(p.low)));
      drawn.push(p);
    }
    if (!top.length) return;

    const line = this.smooth() ? splinePath : linePath;
    const topD = line(top);
    const bottomD = line([...bottom].reverse()).replace(/^M/, 'L');

    // Filled band.
    renderer.create('path', {
      d: `${topD} ${bottomD} Z`,
      fill: alpha(this.color, this.options.fillOpacity ?? 0.35),
      stroke: 'none',
      // A band never takes the pointer from the marks under it (app BUG-554).
      'pointer-events': 'none',
    }, g);
    // Boundary strokes.
    renderer.create('path', { d: topD, fill: 'none', stroke: this.color, 'stroke-width': this.options.lineWidth ?? 2, 'pointer-events': 'none' }, g);
    renderer.create('path', { d: line(bottom), fill: 'none', stroke: this.color, 'stroke-width': this.options.lineWidth ?? 2, 'pointer-events': 'none' }, g);

    // Markers at each end, on by default; `marker: { enabled: false }` hides
    // them but every point stays hoverable via an invisible hit target.
    const marker = this.options.marker;
    const visible = marker?.enabled !== false;
    // No tooltip, no hit targets: a band that only shades (app BUG-554).
    if (this.options.tooltip?.enabled === false && !visible) return;
    drawn.forEach((p, i) => {
      for (const pt of [top[i], bottom[i]]) {
        const el = visible
          ? drawMarker(renderer, g, pt.x, pt.y, {
              symbol: marker?.symbol ?? 'circle',
              radius: marker?.radius ?? 3.5,
              fill: marker?.fillColor ?? this.color,
              stroke: marker?.lineColor ?? '#fff',
              strokeWidth: marker?.lineWidth ?? 1,
              width: marker?.width,
              height: marker?.height,
              vertical: ctx.inverted,
            })
          : renderer.create('circle', {
              cx: pt.x, cy: pt.y, r: 8, fill: 'transparent',
              'pointer-events': 'all', class: 'facet-point-hit',
            }, g);
        ctx.registerHover(el, p);
        el.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
        el.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
        el.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));
      }
    });
  }
}
