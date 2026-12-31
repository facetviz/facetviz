/**
 * Heatmap series. Each point has an `x` and `y` category plus a `value`; cells
 * are laid out on a category × category grid and coloured by value along a
 * sequential scale. Self-contained (non-cartesian): it draws its own row/column
 * labels within the plot rectangle.
 */

import { localNumber } from '../core/locale.js';
import { minOf, maxOf } from '../core/utils.js';
import { BaseSeries, SeriesCapabilities, SeriesRenderContext } from './base.js';
import { lerpColor, readableOn } from '../core/colors.js';
import { cellLabelAttrs } from './data-label.js';
import { FONTS } from '../core/defaults.js';
import { THEME, scaledFontPx } from '../core/theme.js';

/** A heatmap's own options. */
export interface HeatmapSeriesOptions {
  /** Where the column labels go: under the grid (default) or above it. */
  columnLabels?: 'bottom' | 'top';
  /** false: no line between the grid and the column labels. */
  axisLine?: boolean;
  /** The columns' order (x values), and which there are: else the order
   * they first appear in, so a first row missing one would move it last. */
  columns?: Array<string | number>;
  /** The rows' order (y values), likewise. */
  rows?: Array<string | number>;
  /**
   * Corner radius of each cell, px (default 2).
   * @default 0
   */
  borderRadius?: number;
  /** The cells' fill opacity, 0 … 1 (default 1). A point's own `opacity`
   * wins. */
  opacity?: number;
}

/** A cell's place: its point's `column` and `row` indexes into `columns`
 * and `rows` when it has them, so two columns of one name each keep their
 * own cells; else found by name. */
interface HeatmapPointPlace {
  column?: number;
  row?: number;
  opacity?: number;
}

export class HeatmapSeries extends BaseSeries {
  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: false, stackable: false };
  }

  private axisValues(field: 'x' | 'y'): string[] {
    const given = (this.options as HeatmapSeriesOptions)[field === 'x' ? 'columns' : 'rows'];
    if (given?.length) return given.map((v) => String(v ?? ''));
    const seen: string[] = [];
    for (const p of this.points) {
      const v = String((field === 'x' ? p.x : p.options.y) ?? '');
      if (!seen.includes(v)) seen.push(v);
    }
    return seen;
  }

  /** How the column labels fit their cells: straight, or angled at 45°
   * (then `depth` px deep, each cut to fit at most 40% of the chart's
   * height) with every `step`th drawn so neighbours don't touch. */
  private columnLabelFit(
    renderer: SeriesRenderContext['renderer'],
    cols: string[],
    cw: number,
    height: number,
  ): { angled: boolean; step: number; depth: number; text: (c: string) => string } {
    const width = (t: string) => renderer.measureText(t, FONTS.axisLabel).width;
    const widest = maxOf(cols.map(width));
    if (widest <= cw - 4) return { angled: false, step: 1, depth: 0, text: (c) => c };
    // Angled text's lines sit a line height apart across the cells: about
    // 16 px for 11 px labels.
    const step = Math.max(1, Math.ceil(16 / Math.max(cw, 1)));
    const room = Math.max(24, height * 0.4) / Math.SQRT1_2;
    const text = (c: string) => {
      if (width(c) <= room) return c;
      let cut = c;
      while (cut.length > 1 && width(`${cut}…`) > room) cut = cut.slice(0, -1);
      return `${cut}…`;
    };
    const longest = Math.min(widest, room);
    return { angled: true, step, depth: Math.ceil(longest * Math.SQRT1_2) + 6, text };
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer, plot } = ctx;
    const g = renderer.group({ class: `facet-series facet-heatmap ${this.name}` }, renderer.root);

    const cols = this.axisValues('x');
    const rows = this.axisValues('y');
    if (!cols.length || !rows.length) return;

    const opts = this.options as HeatmapSeriesOptions;
    const top = opts.columnLabels === 'top';
    // Room for the widest row label, as measured (at most 40% of the width).
    const leftPad = 8 + Math.min(plot.width * 0.4, Math.max(0, ...rows.map((r) => renderer.measureText(r, FONTS.axisLabel).width)));
    const gx = plot.x + leftPad;
    let gw = plot.width - leftPad - 8;
    // Column labels too wide for their cells are angled (45°), and when
    // even angled ones would touch, only every Nth is drawn.
    let fit = this.columnLabelFit(renderer, cols, gw / cols.length, plot.height);
    if (top && fit.angled) {
      // Above the grid they lean right, past the last column: room for that.
      gw = Math.max(gw / 2, gw - (fit.depth - 6));
      fit = this.columnLabelFit(renderer, cols, gw / cols.length, plot.height);
    }
    const cw = gw / cols.length;
    // The gap between cells goes before the cells themselves do: none once
    // they're under 4 px, and never a negative size (BUG-1086).
    // Room for the column labels, under the grid or above it.
    const labelPad = fit.angled ? fit.depth + 12 : 22;
    const gy = plot.y + (top ? labelPad : 6);
    const gh = plot.height - labelPad - 6;
    const ch = Math.max(0, gh) / rows.length;
    const gapX = cw >= 4 ? 1 : 0;
    const gapY = ch >= 4 ? 1 : 0;

    // A cell's value; none (missing, null, NaN) leaves the cell empty: it
    // takes no part in the colour range and has no label. `p.y` is the row's
    // name here, so it's only the value when it's a number.
    const valueOf = (p: (typeof this.points)[number]): number | undefined => {
      const v = p.options.value ?? p.y;
      return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
    };
    const values = this.points.map(valueOf).filter((v): v is number => v !== undefined);
    const min = values.length ? minOf(values) : 0, max = values.length ? maxOf(values) : 0;
    const lo = '#eaf3fb';
    const hi = this.color;
    const colorFor = (v: number) => lerpColor(lo, hi, max === min ? 0.5 : (v - min) / (max - min));

    // Cells.
    for (const p of this.points) {
      const place = p.options as HeatmapPointPlace;
      const ci = typeof place.column === 'number' ? place.column : cols.indexOf(String(p.x ?? ''));
      const ri = typeof place.row === 'number' ? place.row : rows.indexOf(String(p.options.y ?? ''));
      if (ci < 0 || ri < 0 || ci >= cols.length || ri >= rows.length) continue;
      const opacity = place.opacity ?? opts.opacity;
      const value = valueOf(p);
      const x = gx + ci * cw;
      const y = gy + ri * ch;
      const el = renderer.create('rect', {
        x: x + gapX, y: y + gapY, width: Math.max(0, cw - 2 * gapX), height: Math.max(0, ch - 2 * gapY), rx: Math.max(0, Math.min(opts.borderRadius ?? 2, cw / 2 - 1, ch / 2 - 1)),
        fill: p.color ?? (value === undefined ? THEME.axis.gridLineColor : colorFor(value)), class: 'facet-point',
        ...(opacity != null && opacity < 1 ? { 'fill-opacity': Math.max(0, opacity) } : {}),
      }, g);
      // Value label if the cell is roomy enough and the chart itself isn't
      // too small for data-style labels (see `Chart.suppressDataLabels`).
      // `dataLabels.enabled: false` hides them; a `formatter` writes them.
      const dl = this.options.dataLabels;
      // In a small cell the label shrinks to fit, down to 7px, rather than
      // every label going at once.
      const px = Math.min(parseFloat(scaledFontPx(10)), ch - 5);
      const size = `${px}px`;
      if (value !== undefined && dl?.enabled !== false && !ctx.suppressDataLabels && px >= 7 && cw > 14) {
        const fill = p.color ?? colorFor(value);
        const lctx = { x: p.x ?? '', y: value, point: p.options, series: this.name, name: p.name, index: p.index, color: fill };
        const text = dl?.formatter ? dl.formatter(lctx) : localNumber(value);
        // Too wide for its cell: left to the tooltip (the cell keeps its hover).
        if (!text || text.length * px * 0.58 <= cw - 4) renderer.text(text, x + cw / 2 + (dl?.offsetX || 0), y + ch / 2 + (dl?.offsetY || 0), {
          'text-anchor': 'middle', 'dominant-baseline': 'middle', ...FONTS.dataLabel,
          // Light or dark by the cell's own fill, whatever ramp drew it.
          ...cellLabelAttrs(dl, readableOn(fill), size, lctx),
          // The cell under it takes the hover and clicks, as a pie slice's label lets its slice.
          'pointer-events': 'none',
        }, g);
      }
      ctx.registerHover(el, p);
      el.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
      el.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
      el.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));
    }

    // Column labels, under the grid or above it.
    cols.forEach((c, i) => {
      if (i % fit.step) return;
      const x = gx + i * cw + cw / 2;
      if (!fit.angled) {
        renderer.text(c, x, top ? gy - 8 : gy + gh + 14, { 'text-anchor': 'middle', ...FONTS.axisLabel }, g);
        return;
      }
      // Angled up and to the right, ending (above) or starting (below) at the cell.
      const y = top ? gy - 6 : gy + gh + 8;
      const el = renderer.text(fit.text(c), x, y, { 'text-anchor': top ? 'start' : 'end', 'dominant-baseline': 'middle', ...FONTS.axisLabel }, g);
      el.setAttribute('transform', `rotate(-45 ${x} ${y})`);
      if (fit.text(c) !== c) el.appendChild(renderer.create('title', {})).textContent = c;
    });
    // Row labels (cut with … past their room, the whole name in a title).
    const rowRoom = leftPad - 8;
    const rowText = (r: string) => {
      const width = (t: string) => renderer.measureText(t, FONTS.axisLabel).width;
      if (width(r) <= rowRoom) return r;
      let cut = r;
      while (cut.length > 1 && width(`${cut}…`) > rowRoom) cut = cut.slice(0, -1);
      return `${cut}…`;
    };
    // Rows too thin for a label each get every Nth, as columns do, so
    // labels never pile on each other.
    const rowStep = Math.max(1, Math.ceil(14 / Math.max(ch, 0.01)));
    rows.forEach((r, i) => {
      if (i % rowStep) return;
      const t = rowText(r);
      const el = renderer.text(t, gx - 6, gy + i * ch + ch / 2, { 'text-anchor': 'end', 'dominant-baseline': 'middle', ...FONTS.axisLabel }, g);
      if (t !== r) el.appendChild(renderer.create('title', {})).textContent = r;
    });
    // The line between the grid and the column labels.
    if (opts.axisLine !== false) {
      const ly = top ? gy : gy + gh;
      renderer.create('line', { x1: gx, y1: ly, x2: gx + gw, y2: ly, stroke: THEME.axis.lineColor, class: 'facet-heatmap-line' }, g);
    }
  }
}
