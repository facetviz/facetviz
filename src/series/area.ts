/**
 * Area / areaspline series. Extends {@link LineSeries} for the top boundary and
 * closes the shape down to a baseline — which follows the stack floor when the
 * series is stacked, giving correct stacked-area rendering.
 */

import { LineSeries } from './line.js';
import { CanvasHit, SeriesRenderContext } from './base.js';
import { alpha } from '../core/colors.js';
import { closedSplinePath, linePath, splinePath, Pt } from './paths.js';
import type { Point } from '../core/point.js';
import { drawPointLabels } from './data-label.js';
import { polarPoint } from "./polar.js";
import type { AreaFillColor, LinearGradientColor } from "../core/options.js";

let areaGradientId = 0;

function isLinearGradient(fill: AreaFillColor): fill is LinearGradientColor {
  return typeof fill !== "string" && !!fill.linearGradient;
}

function areaFill(ctx: SeriesRenderContext, fill: AreaFillColor): string {
  if (!isLinearGradient(fill)) return fill;

  const { renderer } = ctx;
  const id = `facet-area-gradient-${++areaGradientId}`;
  const defs = renderer.create("defs", {}, renderer.root);
  const spec = fill.linearGradient;
  const gradient = renderer.create(
    "linearGradient",
    {
      id,
      x1: spec.x1 ?? 0,
      y1: spec.y1 ?? 0,
      x2: spec.x2 ?? 0,
      y2: spec.y2 ?? 1,
      gradientUnits: spec.gradientUnits ?? "objectBoundingBox",
    },
    defs,
  );
  for (const [offset, color, opacity] of fill.stops) {
    renderer.create(
      "stop",
      {
        offset,
        "stop-color": color,
        "stop-opacity": opacity,
      },
      gradient,
    );
  }
  return `url(#${id})`;
}

/** A point's outer edge (where its line and marker go) and its floor. A
 * negative value in a stack split by sign hangs down from its base: its
 * outer edge is the bottom (stackLow), not the base (app BUG-518). Null
 * for no value. */
function areaEdges(p: Point): [number, number] | null {
  const hi = p.stackHigh !== undefined ? p.stackHigh : p.y;
  if (hi === undefined) return null;
  const lo = p.stackLow !== undefined ? p.stackLow : 0;
  return p.y !== undefined && p.y < 0 && p.stackHigh !== undefined && p.stackLow !== undefined && p.stackLow < p.stackHigh ? [lo, hi] : [hi, lo];
}

let blendFillId = 0;

/** A fill shading left to right through its points' colours (a number on
 * Color), at the fill's opacity (app BUG-522). */
function blendedFill(ctx: SeriesRenderContext, seg: Array<{ pt: Pt; p: Point }>, color: string, opacity: number): string {
  if (seg.length < 2) return alpha(seg[0]?.p.color ?? color, opacity);
  const { renderer } = ctx;
  const x0 = seg[0].pt.x;
  const x1 = seg[seg.length - 1].pt.x;
  const id = `facet-area-blend-${++blendFillId}`;
  const defs = renderer.create('defs', {}, renderer.root);
  const gradient = renderer.create('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: x0, y1: 0, x2: x1, y2: 0 }, defs);
  for (const { pt, p } of seg) {
    renderer.create('stop', { offset: x1 === x0 ? 0 : (pt.x - x0) / (x1 - x0), 'stop-color': p.color ?? color, 'stop-opacity': opacity }, gradient);
  }
  return `url(#${id})`;
}

export class AreaSeries extends LineSeries {
  private smooth(): boolean {
    return this.type === 'areaspline';
  }

  protected override buildPath(pts: Pt[]): string {
    return this.smooth() ? splinePath(pts) : linePath(pts);
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer } = ctx;
    const configuredFill = this.options.fillColor;
    const fill = configuredFill !== undefined
      ? areaFill(ctx, configuredFill)
      : alpha(this.color, this.options.fillOpacity ?? 0.35);
    const g = renderer.group({ class: `facet-series facet-area ${this.name}` }, renderer.root);

    let top: Pt[] = [];
    let bottom: Pt[] = [];
    const hover: Array<{ pt: Pt; p: Point }> = [];
    // `chart.inverted` swaps which scale carries the category vs. the
    // value axis (same convention as ColumnSeries.render / LineSeries).
    const catScale = ctx.polar
      ? ctx.xScale
      : ctx.inverted
        ? ctx.yScale
        : ctx.xScale;
    const valScale = ctx.polar
      ? ctx.yScale
      : ctx.inverted
        ? ctx.xScale
        : ctx.yScale;

    // A polar area with no gaps goes all the way round: its fill is the ring
    // between the closed top and the closed floor.
    const round =
      ctx.polar &&
      !ctx.inverted &&
      this.points.length > 2 &&
      this.points.every((p) => (p.stackHigh ?? p.y) !== undefined);
    const width = this.options.lineWidth ?? this.options.size ?? 2;
    const blend = this.options.blendPointColors === true && !ctx.polar;
    let seg: Array<{ pt: Pt; p: Point }> = [];
    const drawSegment = () => {
      if (!top.length) return;
      const line = this.smooth() ? splinePath : linePath;
      const loop = (pts: Pt[]) => (this.smooth() ? closedSplinePath(pts) : `${linePath(pts)} Z`);
      const reversedBottom = [...bottom].reverse();
      const topD = round ? loop(top) : line(top);
      const bottomD = line(reversedBottom).replace(/^M/, 'L');
      renderer.create('path', {
        d: round ? `${topD} ${loop(reversedBottom)}` : `${topD} ${bottomD} Z`,
        fill: blend && configuredFill === undefined ? blendedFill(ctx, seg, this.color, this.options.fillOpacity ?? 0.35) : fill,
        stroke: 'none',
        // The fill never takes the pointer: in a stack it lies over the
        // series before it, whose markers must stay reachable (app BUG-512).
        'pointer-events': 'none',
        ...(round ? { 'fill-rule': 'evenodd' } : {}),
      }, g);
      if (blend) {
        // A colour per point (a number on Color): the outline shades along.
        this.renderBlended(ctx, g, [seg]);
      } else {
        renderer.create('path', {
          d: topD,
          fill: 'none',
          stroke: this.color,
          'stroke-width': width,
          'stroke-linejoin': 'round',
          'pointer-events': 'none',
          ...(this.options.dashStyle ? { 'stroke-dasharray': this.options.dashStyle } : {}),
        }, g);
      }
      // A lone point between gaps has no width to fill: without markers it
      // would vanish, so it gets a dot as wide as the line (as on a line).
      if (top.length === 1 && this.options.marker?.enabled !== true) {
        renderer.create('circle', { cx: top[0].x, cy: top[0].y, r: Math.max(2, width), fill: seg[0]?.p.color ?? this.color, class: 'facet-area-lone' }, g);
      }
      top = [];
      bottom = [];
      seg = [];
    };

    for (const p of this.points) {
      const edges = areaEdges(p);
      if (!edges) {
        drawSegment();
        continue;
      }
      const [hi, lo] = edges;
      const catPx = catScale.scale(p.x);
      const topPt = ctx.polar
        ? polarPoint(ctx, p.x, hi)
        : ctx.inverted
        ? { x: valScale.scale(hi), y: catPx }
        : { x: catPx, y: valScale.scale(hi) };
      const botPt = ctx.polar
        ? polarPoint(ctx, p.x, lo)
        : ctx.inverted
        ? { x: valScale.scale(lo), y: catPx }
        : { x: catPx, y: valScale.scale(lo) };
      top.push(topPt);
      bottom.push(botPt);
      hover.push({ pt: topPt, p });
      seg.push({ pt: topPt, p });
    }
    drawSegment();

    this.renderMarkers(ctx, g, hover);
    drawPointLabels(ctx.renderer, g, this.options.dataLabels, this.name, hover, this.color);
  }

  /**
   * A stacked area painted on the canvas, for thousands of points: the same
   * outline paths as {@link render} (straight or smooth, through `Path2D`),
   * fill, line, width and dashes. Unstacked areas take the chart's own
   * canvas path. Null with markers, data labels, a fill color of its own
   * (it may be a gradient) or on a polar chart: those stay in SVG.
   */
  override renderCanvas(ctx: SeriesRenderContext, c: CanvasRenderingContext2D): CanvasHit[] | null {
    if (
      !this.options.stacking ||
      ctx.polar ||
      this.options.fillColor !== undefined ||
      this.options.blendPointColors === true ||
      this.options.marker?.enabled === true ||
      this.options.dataLabels?.enabled
    ) {
      return null;
    }
    const catScale = ctx.inverted ? ctx.yScale : ctx.xScale;
    const valScale = ctx.inverted ? ctx.xScale : ctx.yScale;
    const at = (cat: number, v: number): Pt => (ctx.inverted ? { x: v, y: cat } : { x: cat, y: v });
    const line = this.smooth() ? splinePath : linePath;
    const fill = alpha(this.color, this.options.fillOpacity ?? 0.35);
    const hits: CanvasHit[] = [];
    let top: Pt[] = [];
    let bottom: Pt[] = [];
    const drawSegment = () => {
      if (!top.length) return;
      const topD = line(top);
      const bottomD = line([...bottom].reverse()).replace(/^M/, 'L');
      c.fillStyle = fill;
      c.fill(new Path2D(`${topD} ${bottomD} Z`));
      c.strokeStyle = this.color;
      c.lineWidth = this.options.lineWidth ?? this.options.size ?? 2;
      c.lineJoin = 'round';
      c.setLineDash(this.options.dashStyle ? this.options.dashStyle.split(/[\s,]+/).map(Number) : []);
      c.stroke(new Path2D(topD));
      c.setLineDash([]);
      top = [];
      bottom = [];
    };
    for (const p of this.points) {
      const edges = areaEdges(p);
      if (!edges) {
        drawSegment();
        continue;
      }
      const [hi, lo] = edges;
      const catPx = catScale.scale(p.x);
      const topPt = at(catPx, valScale.scale(hi));
      top.push(topPt);
      bottom.push(at(catPx, valScale.scale(lo)));
      hits.push({ point: p, x: topPt.x, y: topPt.y });
    }
    drawSegment();
    return hits;
  }
}
