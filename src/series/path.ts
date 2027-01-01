/**
 * Path and polygon series: points joined in the order they are given, not
 * along the x axis. A path is a connected scatter plot, such as two measures
 * moving together through time; a polygon is a closed, filled shape. A `null`
 * ends one piece and starts the next, and a polygon's piece inside another
 * is a hole in it.
 */

import { LineSeries } from './line.js';
import type { SeriesCapabilities, SeriesRenderContext } from './base.js';
import type { SeriesOptions } from '../core/options.js';
import { linePath } from './paths.js';
import { drawPointLabels } from './data-label.js';

export class PathSeries extends LineSeries {
  constructor(options: SeriesOptions, categories?: string[]) {
    // A path's points are values to read; a polygon's are only its corners.
    super({ ...options, marker: { enabled: options.type !== 'polygon', ...options.marker } }, categories);
  }

  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: true, stackable: false };
  }

  override render(ctx: SeriesRenderContext): void {
    if (this.type !== 'polygon') return super.render(ctx);
    const { renderer } = ctx;
    const { fillColor, fillOpacity, opacity, lineWidth, size, dashStyle } = this.options;
    const g = renderer.group({ class: `facet-series facet-line facet-polygon ${this.name}` }, renderer.root);
    const marks = renderer.group({ class: 'facet-line-marks', opacity }, g);
    const pieces = this.pixelSegments(ctx);
    renderer.create('path', {
      d: pieces.map((piece) => `${linePath(piece.map((d) => d.pt))} Z`).join(' '),
      fill: typeof fillColor === 'string' ? fillColor : this.color,
      'fill-opacity': fillOpacity ?? 0.35,
      'fill-rule': 'evenodd',
      stroke: this.color,
      'stroke-width': lineWidth ?? size ?? 2,
      'stroke-linejoin': 'round',
      'stroke-dasharray': dashStyle,
    }, marks);
    const corners = pieces.flat();
    this.renderMarkers(ctx, marks, corners);
    drawPointLabels(renderer, g, this.options.dataLabels, this.name, corners, this.color);
  }
}
