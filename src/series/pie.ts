/**
 * Pie / donut series. Ignores the cartesian axes and instead lays slices out
 * around the plot-area centre. `donut` (or an `innerSize`) carves a hole.
 */

import { BaseSeries, SeriesCapabilities, SeriesRenderContext, LegendEntry } from './base.js';
import { paletteColor, shade, textOn } from '../core/colors.js';
import { FONTS } from '../core/defaults.js';
import { THEME } from '../core/theme.js';
import { formatNumber, formatString, sum, minOf, maxOf } from '../core/utils.js';
import type { Point } from '../core/point.js';
import { pointField } from '../core/point.js';
import type { LabelContext } from '../core/options.js';
import { roundedSectorPath } from './polar.js';
import { drawDataLabel, dataLabelFontSize, dataLabelTextAttrs } from './data-label.js';

/** Hovered-value label drawn inside a pie/donut's hollow centre. */
export interface PieCenterLabelOptions {
  /**
   * Show the hovered value in the centre. Defaults to true when a hole exists.
   * @default true
   */
  enabled?: boolean;
  /**
   * Token string, e.g. '{name}: {y:,.1f}' or '{percentage:.0f}%'.
   * @default '{y}'
   */
  format?: string;
  /** Custom text callback. Overrides `format`. */
  formatter?: (ctx: LabelContext) => string;
  /** What the centre reads when no slice is hovered, e.g. the total. A
   * second line (after a newline) is drawn smaller under the first. */
  idle?: string;
  /**
   * Text colour.
   * @default theme
   */
  color?: string;
  /**
   * CSS font size, e.g. '20px'.
   * @default adaptive
   */
  fontSize?: string;
  /**
   * CSS font weight, e.g. '600'.
   * @default '600'
   */
  fontWeight?: string;
  /**
   * CSS font family.
   * @default theme
   */
  fontFamily?: string;
}

/** Pie/donut's series-level fields. */
export interface PieSeriesOptions {
  /** Inner radius as a percentage string, e.g. '60%' (makes a donut). */
  innerSize?: string;
  /** Outer radius as a percentage of the largest radius that fits, e.g.
   * '80%' (default '100%'). */
  outerSize?: string;
  /** Where the first slice starts, in degrees clockwise from 12 o'clock
   * (default 0). */
  startAngle?: number;
  /**
   * Hovered-value label displayed inside the hollow centre.
   * @default enabled
   */
  centerLabel?: PieCenterLabelOptions;
  /** The whole the slices are shares of, when more than the points drawn
   * add up to (values left off the chart): the slices fill their share of
   * a turn and the rest is left empty. */
  total?: number;
  /**
   * Multi-level (two-dimension) rings: field names read from each point. The
   * first is the inner ring (grouped totals), the second the outer ring
   * (breakdown within each inner slice). Outer slices are shaded variants of
   * their parent's colour.
   */
  dimensions?: string[];
}

/** The centre readout: `set` shows a text, `idle` the resting one. */
interface CenterReadout { set: (text: string) => void; idle: () => void }

interface PieCenter {
  cx: number;
  cy: number;
  radius: number;
  margin: number;
  /** `outside` is an explicit opt-out of the default inside-first layout. */
  labelMode: 'adaptive' | 'outside';
}

/**
 * Tracks the last drawn outside label's y position on each side of the pie,
 * so a shrunk chart with cramped slices thins its own labels out — skipping
 * whichever would collide — instead of the chart forcing every label off.
 */
/** Where outside labels already sit, per side, so a new one keeps clear of
 * every one placed (with a start angle a side is walked in two passes). */
interface LabelLayout { placed: { left: number[]; right: number[] } }

export class PieSeries extends BaseSeries {
  /** Labels already worked out this render (for the room beside the pie). */
  private labelTexts = new Map<Point, string>();

  override capabilities(): SeriesCapabilities {
    return { grouped: false, cartesian: false, stackable: false, pointLegend: true };
  }

  /** The whole the visible slices are shares of: their positive values,
   * or the series' `total` when that's more. */
  private whole(points: Point[]): number {
    const drawn = sum(points.map((p) => Math.max(0, p.y ?? 0)));
    const total = this.options.total;
    return typeof total === 'number' && Number.isFinite(total) && total > drawn ? total : drawn;
  }

  /** A tooltip's percentage is of the same whole as the slices: positive,
   * visible values (BUG-612 in the app). */
  override percentTotal(): number {
    return this.dims() ? sum(this.visiblePoints().map((p) => Math.max(0, p.y ?? 0))) : this.whole(this.visiblePoints());
  }

  private dims(): string[] | undefined {
    const d = this.options.dimensions;
    return Array.isArray(d) && d.length >= 2 ? d : undefined;
  }

  /** Distinct first-dimension groups (encounter order) for multi-level pies. */
  private groups(): string[] {
    const dims = this.dims();
    if (!dims) return [];
    const seen: string[] = [];
    for (const p of this.points) {
      const k = String(pointField(p.options, dims[0]) ?? '');
      if (!seen.includes(k)) seen.push(k);
    }
    return seen;
  }

  private innerRatio(): number {
    if (this.type === 'donut') {
      return this.parsePercent(this.options.innerSize ?? '60%');
    }
    return this.options.innerSize ? this.parsePercent(this.options.innerSize) : 0;
  }

  private outerRatio(): number {
    if (!this.options.outerSize) return 1;
    const n = parseFloat(this.options.outerSize);
    return Number.isNaN(n) ? 1 : Math.min(1, Math.max(0.1, n / 100));
  }

  /** The first slice's start: 12 o'clock, turned clockwise by `startAngle`. */
  /** The line between slices: the background's colour and 1px unless the
   *  series sets `borderColor` / `borderWidth` (0 draws none). */
  private sliceBorder(ctx: SeriesRenderContext): { stroke?: string; 'stroke-width'?: number } {
    const width = this.options.borderWidth ?? 1;
    return width > 0 ? { stroke: this.options.borderColor ?? ctx.background ?? '#ffffff', 'stroke-width': width } : {};
  }

  private startRadians(): number {
    const deg = this.options.startAngle ?? 0;
    return -Math.PI / 2 + ((Number.isFinite(deg) ? deg : 0) * Math.PI) / 180;
  }

  private parsePercent(v: string): number {
    const n = parseFloat(v);
    return Number.isNaN(n) ? 0 : Math.min(0.95, Math.max(0, n / 100));
  }

  override render(ctx: SeriesRenderContext): void {
    const { renderer, plot } = ctx;
    const g = renderer.group({ class: `facet-series facet-pie ${this.name}` }, renderer.root);

    const dl = this.options.dataLabels;
    const labelsEnabled = !!dl?.enabled;
    this.labelTexts = new Map();
    const labelMode = dl?.position === 'outside' ? 'outside' : 'adaptive';
    // Adaptive labels can fall back beyond the rim, so reserve leader-line room.
    const margin = labelsEnabled ? 48 : 6;
    // Sideways, room for the widest label (leader, stub and text), up to a
    // third of the width each side, so labels stay inside the plot.
    const sideMargin = labelsEnabled && !this.dims() ? Math.max(margin, Math.min(plot.width / 3, this.widestLabel(ctx) + 34)) : margin;
    const c: PieCenter = {
      cx: plot.x + plot.width / 2,
      cy: plot.y + plot.height / 2,
      radius: Math.max(10, Math.min(plot.width / 2 - sideMargin, plot.height / 2 - margin) * this.outerRatio()),
      margin,
      labelMode,
    };

    if (this.dims()) { this.renderMultiLevel(ctx, g, c); return; }

    const layout: LabelLayout = { placed: { left: [], right: [] } };
    const innerR = c.radius * this.innerRatio();
    const centerValue = this.drawCenterValue(ctx, g, c, innerR);
    // Only draw visible slices; total is over visible points so hiding a slice
    // via the legend redistributes the remaining ones. A negative or zero
    // value has no slice, so it isn't in the total either (else the slices
    // would add up past a full turn and the shares past 100%).
    const points = this.visiblePoints();
    const total = this.whole(points);
    if (total <= 0) return;

    // Variable-radius pie: when points carry a `z`, each slice's outer radius
    // scales with z (angle still comes from y). Smallest slice keeps 45% radius.
    const zs = points.map((p) => p.options.z).filter((z): z is number => typeof z === 'number' && Number.isFinite(z));
    const variable = zs.length > 0;
    const zMin = variable ? minOf(zs) : 0;
    const zMax = variable ? maxOf(zs) : 1;
    const minR = innerR + (c.radius - innerR) * 0.45;
    const radiusFor = (p: Point) => {
      const z = p.options.z;
      if (!variable || typeof z !== 'number' || !Number.isFinite(z)) return c.radius;
      return minR + (c.radius - minR) * (zMax === zMin ? 1 : (z - zMin) / (zMax - zMin));
    };

    let angle = this.startRadians();
    points.forEach((p) => {
      const value = p.y ?? 0;
      if (value <= 0) return;
      const sweep = (value / total) * Math.PI * 2;
      const end = angle + sweep;
      const color = p.color ?? paletteColor(ctx.colors, this.points.indexOf(p));
      const rr = radiusFor(p);

      const path = this.slicePath(c.cx, c.cy, rr, innerR, angle, end);
      const el = renderer.create('path', { d: path, fill: color, ...this.sliceBorder(ctx), class: 'facet-point' }, g);
      ctx.registerHover(el, p, { center: { x: c.cx, y: c.cy } });
      this.bindCenterValue(el, p, centerValue, total, color);
      el.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
      el.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
      el.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));

      const label = this.labelTexts.get(p) ?? this.labelText(p, p.name ?? p.x, value, total);
      this.drawLabel(ctx, g, c, rr, innerR, angle, end, label, color, layout, this.sliceContext(p, value, total, color));
      angle = end;
    });
    // Values off the chart still count in the whole: their room is left
    // empty, outlined.
    const turn = this.startRadians() + Math.PI * 2;
    if (turn - angle > 1e-6) {
      renderer.create('path', {
        d: this.slicePath(c.cx, c.cy, c.radius, innerR, angle, turn),
        fill: 'none', stroke: THEME.legend.hiddenColor, 'stroke-dasharray': '3 3', 'stroke-width': 1,
        'pointer-events': 'none', class: 'facet-pie-rest',
      }, g);
    }
  }

  /** The widest outside label's width, as drawn, for the room beside the
   * pie. */
  private widestLabel(ctx: SeriesRenderContext): number {
    const dl = this.options.dataLabels!;
    const points = this.visiblePoints();
    const total = this.whole(points);
    if (total <= 0) return 0;
    const attrs = { ...FONTS.dataLabel, 'font-size': dataLabelFontSize(dl), ...dataLabelTextAttrs(dl) };
    let widest = 0;
    for (const p of points) {
      const value = p.y ?? 0;
      if (value <= 0) continue;
      const text = this.labelText(p, p.name ?? p.x, value, total);
      // Worked out once: a formatter is called once per label.
      this.labelTexts.set(p, text);
      if (text) widest = Math.max(widest, ctx.renderer.measureText(text, attrs).width);
    }
    return widest + Math.abs(dl.offsetX ?? 0);
  }

  /** Two-dimension pie: inner ring = first field, outer ring = second field. */
  private renderMultiLevel(ctx: SeriesRenderContext, g: SVGGElement, c: PieCenter): void {
    const dims = this.dims()!;
    const { renderer } = ctx;
    const holeR = c.radius * this.innerRatio();
    const midR = holeR + (c.radius - holeR) * 0.55; // inner ring outer edge
    const centerValue = this.drawCenterValue(ctx, g, c, holeR);

    // Group visible points by the inner dimension (encounter order).
    const order = this.groups();
    const buckets = new Map<string, Point[]>();
    for (const g0 of order) buckets.set(g0, []);
    for (const p of this.visiblePoints()) {
      const k = String(pointField(p.options, dims[0]) ?? '');
      buckets.get(k)?.push(p);
    }
    const groupTotal = (ps: Point[]) => sum(ps.map((p) => Math.max(0, p.y ?? 0)));
    const total = sum([...buckets.values()].map(groupTotal));
    if (total <= 0) return;

    const layout: LabelLayout = { placed: { left: [], right: [] } };
    let angle = this.startRadians();
    order.forEach((g0, gi) => {
      const ps = buckets.get(g0) ?? [];
      const gVal = groupTotal(ps);
      if (gVal <= 0) return;
      const sweep = (gVal / total) * Math.PI * 2;
      const end = angle + sweep;
      const base = paletteColor(ctx.colors, gi);

      // Inner slice (the group itself).
      const innerPath = this.slicePath(c.cx, c.cy, midR, holeR, angle, end);
      renderer.create('path', { d: innerPath, fill: base, ...this.sliceBorder(ctx), class: 'facet-point' }, g);
      // Inner label centred within its band, abbreviated to fit the wedge.
      const innerLabelR = (holeR + midR) / 2;
      const mid = (angle + end) / 2;
      // Available width ≈ chord across the wedge at the label radius.
      const chord = 2 * innerLabelR * Math.sin(Math.min(Math.PI, sweep) / 2);
      const bandThickness = midR - holeR;
      const fitted = this.fitText(g0, Math.max(chord, bandThickness) - 4, 6.8);
      if (fitted) {
        renderer.text(fitted, c.cx + innerLabelR * Math.cos(mid), c.cy + innerLabelR * Math.sin(mid), {
          'text-anchor': 'middle', 'dominant-baseline': 'middle', ...FONTS.dataLabel, fill: '#ffffff', 'font-weight': '600',
        }, g);
      }

      // Outer slices (breakdown), shaded variants of the base colour.
      let a2 = angle;
      ps.forEach((p, j) => {
        const value = p.y ?? 0;
        if (value <= 0) return;
        const cs = (value / gVal) * sweep;
        const e2 = a2 + cs;
        const color = p.color ?? shade(base, 0.12 + 0.5 * (ps.length === 1 ? 0 : j / (ps.length - 1)));
        const outerPath = this.slicePath(c.cx, c.cy, c.radius, midR, a2, e2);
        const el = renderer.create('path', { d: outerPath, fill: color, ...this.sliceBorder(ctx), class: 'facet-point' }, g);
        ctx.registerHover(el, p, { center: { x: c.cx, y: c.cy } });
        this.bindCenterValue(el, p, centerValue, total, color);
        el.addEventListener('click', (e: Event) => ctx.onPointEvent('click', p, e));
        el.addEventListener('mouseover', (e: Event) => ctx.onPointEvent('mouseOver', p, e));
        el.addEventListener('mouseout', (e: Event) => ctx.onPointEvent('mouseOut', p, e));

        const name = String(pointField(p.options, dims[1]) ?? p.name ?? p.x);
        const label = this.labelText(p, name, value, total);
        this.drawLabel(ctx, g, c, c.radius, midR, a2, e2, label, color, layout, this.sliceContext(p, value, total, color));
        a2 = e2;
      });
      angle = end;
    });
  }

  // -- Legend (multi-level lists the inner-dimension groups) --------------

  override legendItems(colors: string[]): LegendEntry[] | undefined {
    const dims = this.dims();
    if (!dims) return undefined;
    return this.groups().map((g0, i) => ({
      label: g0,
      color: paletteColor(colors, i),
      visible: this.points.some((p) => String(pointField(p.options, dims[0]) ?? '') === g0 && !this.hiddenPoints.has(p.index)),
    }));
  }

  override onLegendToggle(index: number): void {
    const dims = this.dims();
    if (!dims) return;
    const g0 = this.groups()[index];
    const pts = this.points.filter((p) => String(pointField(p.options, dims[0]) ?? '') === g0);
    const anyVisible = pts.some((p) => !this.hiddenPoints.has(p.index));
    for (const p of pts) {
      if (anyVisible) this.hiddenPoints.add(p.index);
      else this.hiddenPoints.delete(p.index);
    }
  }

  /**
   * Truncate `text` with an ellipsis to fit `availablePx`. Returns '' when even
   * a single character won't fit (label omitted entirely).
   */
  private fitText(text: string, availablePx: number, charW: number): string {
    const maxChars = Math.floor(availablePx / charW);
    if (maxChars < 1) return '';
    if (text.length <= maxChars) return text;
    if (maxChars === 1) return text.slice(0, 1);
    return text.slice(0, maxChars - 1) + '…';
  }

  /** Draw the value readout used by charts with a centre hole: the idle
   * text (if any) at rest. Text after a newline goes on a smaller second
   * line. */
  private drawCenterValue(
    ctx: SeriesRenderContext,
    g: SVGGElement,
    c: PieCenter,
    innerR: number,
  ): CenterReadout | undefined {
    const options = this.options.centerLabel;
    // A hole too small to write in has no readout (app BUG-655).
    if (innerR < 18 || options?.enabled === false) return undefined;
    const size = parseFloat(options?.fontSize ?? '') || Math.max(12, Math.min(24, innerR * 0.38));
    const captionSize = Math.max(10, Math.round(size * 0.5));
    const base = {
      'text-anchor': 'middle',
      'dominant-baseline': 'middle',
      'pointer-events': 'none',
      'aria-hidden': 'true',
      ...FONTS.dataLabel,
      fill: options?.color ?? FONTS.dataLabel.fill,
      'font-family': options?.fontFamily,
    };
    const value = ctx.renderer.text('', c.cx, c.cy, {
      ...base,
      class: 'facet-donut-center-value',
      'font-size': options?.fontSize ?? `${size}px`,
      'font-weight': options?.fontWeight ?? '600',
    }, g);
    const caption = ctx.renderer.text('', c.cx, c.cy, {
      ...base,
      class: 'facet-donut-center-caption',
      'font-size': `${captionSize}px`,
      'font-weight': '400',
      opacity: 0.75,
    }, g);
    // Each line fits the hole: its font size a maximum, shrunk to the
    // hole's width, then cut with "…" (app BUG-655).
    const room = innerR * 2 * 0.82;
    const fit = (el: SVGElement, text: string, max: number, min: number): number => {
      const attrs = { ...base, 'font-size': `${max}px` } as Record<string, string>;
      const w = ctx.renderer.measureText(text, attrs).width;
      let px = w > room ? Math.max(min, (max * room) / w) : max;
      let shown = text;
      if (w * (px / max) > room) {
        while (shown.length > 1 && ctx.renderer.measureText(`${shown}…`, { ...attrs, 'font-size': `${px}px` }).width > room) shown = shown.slice(0, -1);
        shown = `${shown}…`;
      }
      el.textContent = shown;
      el.setAttribute('font-size', `${px}px`);
      return px;
    };
    const set = (text: string) => {
      const [first, ...rest] = text.split('\n');
      const second = rest.join(' ');
      const valueSize = fit(value, first ?? '', size, 10);
      const capSize = second ? fit(caption, second, captionSize, 8) : captionSize;
      if (!second) caption.textContent = '';
      // Two lines sit either side of the centre.
      const gap = second ? (valueSize + capSize) / 2 * 0.55 : 0;
      value.setAttribute('y', String(c.cy - gap));
      caption.setAttribute('y', String(c.cy + gap + 2));
    };
    const readout: CenterReadout = { set, idle: () => set(options?.idle ?? '') };
    readout.idle();
    return readout;
  }

  /** Keep the centre readout in sync with pointer and keyboard hover state. */
  private bindCenterValue(
    el: SVGElement,
    p: Point,
    centerValue: CenterReadout | undefined,
    total: number,
    color: string,
  ): void {
    if (!centerValue) return;
    const show = () => {
      const value = p.y ?? 0;
      const context: LabelContext = {
        x: p.x,
        y: value,
        point: p.options,
        series: this.name,
        name: p.name ?? p.x,
        index: p.index,
        color,
        percentage: total ? (value / total) * 100 : 0,
        total,
      };
      const options = this.options.centerLabel;
      centerValue.set(options?.formatter
        ? options.formatter(context)
        : options?.format
          ? formatString(options.format, { ...context })
          : formatNumber(value, {
              decimals: this.options.tooltip?.valueDecimals,
              prefix: this.options.tooltip?.valuePrefix,
              suffix: this.options.tooltip?.valueSuffix,
            }));
    };
    const hide = () => centerValue.idle();
    el.addEventListener('mouseenter', show);
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focus', show);
    el.addEventListener('blur', hide);
  }

  /** Build the label string for a slice from the series' dataLabels config. */
  private labelText(p: Point, name: string | number | undefined, value: number, total: number): string {
    const dl = this.options.dataLabels;
    if (!dl?.enabled) return ''; // labels disabled → nothing to draw
    const percentage = total ? (value / total) * 100 : 0;
    const label = name ?? '';
    if (dl.formatter) {
      return dl.formatter({ x: p.x, y: value, point: p.options, series: this.name, name: label, index: p.index, color: p.color, percentage, total });
    }
    return formatString(dl.format ?? '{name}: {percentage:.1f}%', {
      name: label, x: p.x, y: value, percentage, total, series: this.name, index: p.index, color: p.color, point: p.options,
    });
  }

  /**
   * Draw a slice label. Labels prefer the middle of the sector and fall back
   * beyond the rim when their rendered bounds do not fit. An explicit
   * `position: 'outside'` skips the inside candidate. Outside labels are joined
   * to the slice with a leader line (elbow + stub) so it is unambiguous which
   * label belongs to which slice.
   *
   * A shrunk pie packs slices (and their labels) closer together. An outside
   * label that would collide with the previous one on its side is skipped,
   * leaving the rest legible.
   */
  /** A slice as its label's `colorOf` reads it. */
  private sliceContext(p: Point, value: number, total: number, color: string): LabelContext {
    return { x: p.x, y: value, point: p.options, series: this.name, name: p.name, index: p.index, color, total, percentage: total ? (value / total) * 100 : undefined };
  }

  private drawLabel(
    ctx: SeriesRenderContext,
    g: SVGGElement,
    c: PieCenter,
    rimR: number,
    innerR: number,
    a0: number,
    a1: number,
    text: string,
    sliceColor: string,
    layout: LabelLayout,
    /** The slice, for `dataLabels.colorOf` (a label coloured by its value). */
    lctx?: LabelContext,
  ): void {
    const dl = this.options.dataLabels;
    if (!dl?.enabled || !text) return;
    const { renderer } = ctx;
    const mid = (a0 + a1) / 2;
    const fontPx = parseFloat(dataLabelFontSize(dl)) || 11;

    if (c.labelMode === 'adaptive') {
      const inside = this.insideLabelPoint(ctx, c, innerR, rimR, a0, a1, text);
      if (inside) {
        drawDataLabel(
          renderer,
          g,
          text,
          // Turned, the label turns about the point found to fit it.
          dl.rotation
            ? { x: inside.x, y: inside.y, anchor: 'middle', verticalAlign: 'middle' }
            : { x: inside.x, y: inside.y + fontPx * 0.35, anchor: 'middle' },
          { ...dl, color: dl.color ?? textOn(sliceColor) },
          lctx,
        );
        return;
      }
    }

    // Leader line: rim point → elbow just outside the rim → short horizontal
    // stub. A label moved (offsetX / offsetY) takes its elbow and stub along,
    // so the line still meets it.
    const dir = Math.cos(mid) >= 0 ? 1 : -1;
    const side = dir > 0 ? 'right' : 'left';
    const ox = dl.offsetX || 0;
    const oy = dl.offsetY || 0;
    const rimX = c.cx + rimR * Math.cos(mid);
    const rimY = c.cy + rimR * Math.sin(mid);
    const elbowR = rimR + 10 + (dl.distance ?? 0);
    let elbowX = c.cx + elbowR * Math.cos(mid) + ox;
    const wantY = c.cy + elbowR * Math.sin(mid) + oy;
    let stubX = elbowX + dir * 16;

    // Keep clear of every label already on this side (with a start angle
    // other than 12 o'clock a side is walked in two passes): a label that
    // would touch one is moved up or down to the nearest free line inside
    // the plot, and only dropped when there's none.
    const placed = layout.placed[side];
    const gap = fontPx + 3;
    const top = ctx.plot.y + fontPx * 0.7;
    const bottom = ctx.plot.y + ctx.plot.height - fontPx * 0.4;
    const free = (y: number) => y >= top && y <= bottom && !placed.some((p) => Math.abs(y - p) < gap);
    // Away from the pie's middle first: up in its top half, down below.
    const away = Math.sin(mid) < 0 ? -1 : 1;
    let elbowY: number | undefined;
    for (let k = 0; k <= 40 && elbowY == null; k++) {
      for (const y of k ? [wantY + away * k * gap / 2, wantY - away * k * gap / 2] : [wantY]) {
        if (free(y)) { elbowY = y; break; }
      }
    }
    if (elbowY == null) return;
    placed.push(elbowY);
    // Moved up or down near the top or bottom, the elbow goes out to clear
    // the ring at its new height, not on it (app BUG-656).
    const dy = elbowY - c.cy;
    if (Math.abs(dy) < elbowR) {
      const clear = c.cx + dir * Math.sqrt(elbowR * elbowR - dy * dy);
      if (dir > 0 ? clear > elbowX : clear < elbowX) {
        elbowX = clear;
        stubX = elbowX + dir * 16;
      }
    }

    // Cut to the room left before the plot's edge.
    const room = dir > 0 ? ctx.plot.x + ctx.plot.width - (stubX + 4) : stubX - 4 - ctx.plot.x;
    const attrs = { ...FONTS.dataLabel, 'font-size': dataLabelFontSize(dl), ...dataLabelTextAttrs(dl) };
    const width = renderer.measureText(text, attrs).width;
    const shown = width > room ? this.fitText(text, room, width / Math.max(1, text.length)) : text;
    if (!shown) return;

    renderer.create('polyline', {
      points: `${rimX},${rimY} ${elbowX},${elbowY} ${stubX},${elbowY}`,
      fill: 'none', stroke: dl.color ?? sliceColor, 'stroke-width': 1,
    }, g);

    drawDataLabel(
      renderer,
      g,
      shown,
      {
        x: stubX + dir * 4,
        y: elbowY + fontPx * 0.35,
        anchor: dir > 0 ? 'start' : 'end',
      },
      // The offset is in the line already.
      { ...dl, offsetX: 0, offsetY: 0 },
      lctx,
    );
  }

  /**
   * Return an inside label centre only when the complete (possibly rotated)
   * text rectangle fits between both radii and both angular edges.
   */
  private insideLabelPoint(
    ctx: SeriesRenderContext,
    c: PieCenter,
    innerR: number,
    rimR: number,
    a0: number,
    a1: number,
    text: string,
  ): { x: number; y: number } | undefined {
    const dl = this.options.dataLabels!;
    const fontSize = dataLabelFontSize(dl);
    const metrics = ctx.renderer.measureText(text, {
      ...FONTS.dataLabel,
      'font-size': fontSize,
      ...dataLabelTextAttrs(dl),
    });
    const width = Math.max(
      metrics.width,
      dl.backgroundColor ? text.length * 6.5 + 8 : 0,
    ) + 6;
    const height = Math.max(metrics.height, dl.backgroundColor ? 15 : 0) + 4;
    const mid = (a0 + a1) / 2;
    const rotation = ((dl.rotation ?? 0) * Math.PI) / 180;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const halfSweep = (a1 - a0) / 2;

    // A pie has more usable width toward the rim; an annular sector is usually
    // roomiest around the middle of its band. Try the natural location first,
    // then nearby radii before deciding that the label belongs outside.
    const preferred = innerR === 0 ? 0.68 : 0.5;
    const ratios = [preferred, 0.6, 0.75, 0.5, 0.4];
    for (const ratio of [...new Set(ratios)]) {
      const labelR = innerR + (rimR - innerR) * ratio + (dl.distance ?? 0);
      const x = c.cx + labelR * Math.cos(mid);
      const y = c.cy + labelR * Math.sin(mid);

      // The closest point can lie part-way along a rectangle edge (especially
      // for donut labels), so check the exact rectangle-to-centre distance in
      // the label's local coordinate system rather than checking corners alone.
      const centreLocalX = -labelR * Math.cos(mid - rotation);
      const centreLocalY = -labelR * Math.sin(mid - rotation);
      const nearestX = Math.max(Math.abs(centreLocalX) - width / 2, 0);
      const nearestY = Math.max(Math.abs(centreLocalY) - height / 2, 0);
      if (Math.hypot(nearestX, nearestY) < innerR + 2) continue;

      let fits = true;
      for (const dx of [-width / 2, width / 2]) {
        for (const dy of [-height / 2, height / 2]) {
          const px = x + dx * cos - dy * sin - c.cx;
          const py = y + dx * sin + dy * cos - c.cy;
          const radius = Math.hypot(px, py);
          if (radius > rimR - 2) fits = false;
          if (halfSweep < Math.PI) {
            const angle = Math.atan2(py, px);
            const delta = Math.atan2(Math.sin(angle - mid), Math.cos(angle - mid));
            if (Math.abs(delta) > halfSweep) fits = false;
          }
        }
      }
      if (fits) return { x, y };
    }
    return undefined;
  }

  private slicePath(cx: number, cy: number, r: number, ir: number, a0: number, a1: number): string {
    const rounded = roundedSectorPath(cx, cy, ir, r, a0, a1, this.options.borderRadius ?? 0);
    if (rounded) return rounded;
    // SVG cannot represent a full circle with a single arc because its start
    // and end points coincide. Split a 100% slice into two half-arcs so pies
    // and donuts with only one point remain visible.
    if (a1 - a0 >= Math.PI * 2 - 1e-10) {
      const am = a0 + Math.PI;
      const x0 = cx + r * Math.cos(a0);
      const y0 = cy + r * Math.sin(a0);
      const xm = cx + r * Math.cos(am);
      const ym = cy + r * Math.sin(am);

      if (ir <= 0) {
        return (
          `M ${cx} ${cy} L ${x0} ${y0} ` +
          `A ${r} ${r} 0 1 1 ${xm} ${ym} A ${r} ${r} 0 1 1 ${x0} ${y0} Z`
        );
      }

      const ix0 = cx + ir * Math.cos(a0);
      const iy0 = cy + ir * Math.sin(a0);
      const ixm = cx + ir * Math.cos(am);
      const iym = cy + ir * Math.sin(am);
      return (
        `M ${x0} ${y0} A ${r} ${r} 0 1 1 ${xm} ${ym} A ${r} ${r} 0 1 1 ${x0} ${y0} ` +
        `L ${ix0} ${iy0} A ${ir} ${ir} 0 1 0 ${ixm} ${iym} A ${ir} ${ir} 0 1 0 ${ix0} ${iy0} Z`
      );
    }

    const large = a1 - a0 > Math.PI ? 1 : 0;
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);

    if (ir <= 0) {
      return `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`;
    }
    const ix0 = cx + ir * Math.cos(a1);
    const iy0 = cy + ir * Math.sin(a1);
    const ix1 = cx + ir * Math.cos(a0);
    const iy1 = cy + ir * Math.sin(a0);
    return (
      `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} ` +
      `L ${ix0} ${iy0} A ${ir} ${ir} 0 ${large} 0 ${ix1} ${iy1} Z`
    );
  }
}
