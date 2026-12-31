/** Renders a single axis (line, grid, ticks, labels, title) from a scale. */

import { plainText, richLines, richSlice, runsOf } from './rich-text.js';
import type { Renderer } from './renderer.js';
import type { Scale } from './scale.js';
import type { AxisOptions, PlotBandOptions } from './options.js';
import { CategoryScale } from './scale.js';
import { FONTS, LAYOUT } from './defaults.js';
import { THEME } from './theme.js';
import { formatString, sanitizeStyle } from './utils.js';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AxisPosition = 'bottom' | 'left' | 'top' | 'right';

export interface AxisConfig {
  renderer: Renderer;
  scale: Scale;
  position: AxisPosition;
  plot: Rect;
  options: AxisOptions;
  /** Draw gridlines spanning the plot area. */
  grid?: boolean;
  /** Scale applied to default outward chrome gaps on constrained charts. */
  spacingScale?: number;
  /** The other axis's scale, where plot lines and bands find their `group`. */
  cross?: Scale;
  /** Canvas address when `options.id` isn't set, e.g. `yAxis[0]`. */
  id?: string;
  /** Which copy of a repeated axis this is, e.g. a small-multiples cell. */
  instance?: string;
}

/** Room an axis subtitle line takes beyond its title, px. */
export const SUBTITLE_LINE = 14;

/** Sub-parts of an axis group, by class, and the canvas kind each reports. */
const AXIS_PARTS: Array<[string, string]> = [
  ['facet-gridline', 'grid'],
  ['facet-minor-gridline', 'grid'],
  ['facet-alternate-grid-band', 'grid'],
  ['facet-plotband', 'plotBand'],
  ['facet-plotband-whisker', 'plotBand'],
  ['facet-plotline', 'plotLine'],
];

/** Up to this many labels are all measured to find the widest. */
const MEASURE_ALL = 200;
/** Past `MEASURE_ALL`, how many of the longest (by characters) are. */
const MEASURE_LONGEST = 50;

/**
 * The widest of these texts in px, in `style`. Past `MEASURE_ALL` texts
 * only the longest `MEASURE_LONGEST` by characters are measured, which
 * hold the widest in practice, so an axis with tens of thousands of
 * categories doesn't measure each one.
 */
export function widestText(renderer: Renderer, texts: string[], style: Record<string, string>): number {
  let pick = texts;
  if (texts.length > MEASURE_ALL) {
    pick = [...new Set(texts)].sort((a, b) => b.length - a.length).slice(0, MEASURE_LONGEST);
  }
  let widest = 0;
  for (const text of pick) widest = Math.max(widest, renderer.measureText(text, style).width);
  return widest;
}

/**
 * Marks `group` as an axis's canvas part (`data-fv-kind="axis"`, its id and
 * instance), and its grid lines, bands, reference lines and title elements
 * with their own kinds and the same id.
 */
export function markAxisParts(
  group: SVGGElement,
  id: string | undefined,
  instance?: string,
  titles: SVGElement[] = [],
): void {
  if (!id) return;
  const mark = (el: Element, kind: string) => {
    el.setAttribute('data-fv-kind', kind);
    el.setAttribute('data-fv-id', id);
    if (instance) el.setAttribute('data-fv-instance', instance);
  };
  mark(group, 'axis');
  for (const [cls, kind] of AXIS_PARTS)
    group.querySelectorAll(`.${cls}`).forEach((el) => mark(el, kind));
  for (const el of titles) mark(el, 'axisTitle');
}

/**
 * Pixel positions for minor grid lines on a continuous scale. Auto spacing
 * creates four evenly spaced guides between each pair of major ticks. A
 * numeric interval uses scale data units and excludes major-tick positions.
 */
export function minorGridPositions(
  scale: Scale,
  interval: number | 'auto',
): number[] {
  if (scale instanceof CategoryScale) return [];
  const majorTicks = scale.ticks();
  if (interval === 'auto') {
    const majorPositions = majorTicks
      .map((tick) => scale.scale(tick))
      .filter(Number.isFinite);
    const positions: number[] = [];
    for (let i = 1; i < majorPositions.length; i++) {
      const start = majorPositions[i - 1];
      const end = majorPositions[i];
      for (let part = 1; part < 5; part++)
        positions.push(start + ((end - start) * part) / 5);
    }
    return positions;
  }

  if (!(interval > 0) || !scale.invert) return [];
  const [rangeStart, rangeEnd] = scale.range();
  const domainStart = scale.invert(rangeStart);
  const domainEnd = scale.invert(rangeEnd);
  const lo = Math.min(domainStart, domainEnd);
  const hi = Math.max(domainStart, domainEnd);
  const epsilon = Math.max(Math.abs(lo), Math.abs(hi), 1) * 1e-10;
  const majorValues = majorTicks
    .filter((tick): tick is number => typeof tick === 'number')
    .map(Number);
  const positions: number[] = [];
  let value = Math.ceil((lo - epsilon) / interval) * interval;

  // Cap generated lines so an accidentally tiny interval cannot lock up the
  // renderer. Validation still reports invalid non-positive intervals.
  for (let count = 0; value <= hi + epsilon && count < 1000; count++, value += interval) {
    const onMajorTick = majorValues.some(
      (major) => Math.abs(major - value) <= epsilon,
    );
    if (!onMajorTick && value > lo + epsilon && value < hi - epsilon)
      positions.push(scale.scale(value));
  }
  return positions;
}

export class Axis {
  constructor(private cfg: AxisConfig) {}

  /** Width crowded category labels are truncated to this render, if any. */
  private fitWidth?: number;
  /** The labels' font size in px when labels.shrinkToFit drew them smaller. */
  private shrunkFont?: number;
  /** A category's slot this render: its width along the bottom, its
   * height up the side (labels.subLabel fits to it). */
  private slotWidth?: number;
  private slotHeight?: number;
  /** Up the side, the labels' column width (labels.align left / center). */
  private sideWidth?: number;

  private get horizontal(): boolean {
    return this.cfg.position === 'bottom' || this.cfg.position === 'top';
  }

  private get labelOffset(): number {
    const value = this.cfg.options.labels?.offset;
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, value)
      : 0;
  }

  render(parent: SVGGElement): void {
    const { renderer, scale, options, position } = this.cfg;
    if (options.enabled === false) return;
    const group = renderer.group({ class: `facet-axis facet-axis-${position}` }, parent);
    const ticks = scale.ticks();
    const isCategory = scale instanceof CategoryScale;

    // Alternating category backgrounds and explicit plot bands sit behind
    // everything else in the axis layer. Explicit bands paint second so they
    // remain the more prominent annotation when the two overlap.
    this.drawAlternateCategoryBands(group);
    this.drawPlotBands(group, 'below');

    // Axis baseline.
    const axisColor = options.lineColor ?? THEME.axis.lineColor;
    if (options.lineWidth !== 0) {
      const line = this.axisLineCoords();
      renderer.create('line', {
        ...line,
        stroke: axisColor,
        'stroke-width': options.lineWidth ?? 1,
      }, group);
    }

    const labelsEnabled = options.labels?.enabled !== false;
    const gridColor = options.gridLineColor ?? THEME.axis.gridLineColor;
    // Whether gridlines show at all is already decided by the caller's
    // `grid` flag (true only for the value axis, regardless of which side
    // it ends up on) — the width shouldn't second-guess that by defaulting
    // to 0 just because this axis happens to be positioned horizontally
    // (true for the value axis itself on an inverted/bar chart).
    const gridWidth = options.gridLineWidth ?? 1;

    // When a categorical axis is too cramped for every label to fit without
    // overlapping, truncate them to their slot or, failing that, thin them
    // out (draw every Nth) — ticks/gridlines still render for every value,
    // only the label text skips. Left alone when the caller already rotated
    // labels to make room.
    this.fitWidth = undefined;
    this.shrunkFont = undefined;
    this.slotWidth = undefined;
    this.slotHeight = undefined;
    this.sideWidth = undefined;
    if (isCategory) {
      const spacing = Math.abs((scale as CategoryScale).fullStep());
      if (spacing > 0) {
        if (this.horizontal) this.slotWidth = spacing - 6;
        else this.slotHeight = spacing;
      }
    }
    let labelStep = Math.max(1, options.labels?.step ?? 1);
    let labelRotation = options.labels?.rotation ?? 0;
    if (isCategory && labelsEnabled && this.horizontal) {
      const band = scale.bandwidth();
      if (band > 0) {
        // Too wide for the slot: smaller first, down to the floor, so the
        // names stay whole and level as the chart narrows.
        const shrink = options.labels?.shrinkToFit;
        if (shrink && options.labels?.rotation === undefined) {
          const texts = ticks.map((t) => this.labelText(scale, t));
          const size = parseFloat(this.labelStyle()["font-size"] ?? "11") || 11;
          const floor = Math.min(size, typeof shrink === "number" ? shrink : 9);
          const wide = widestText(renderer, texts, this.labelStyle());
          // Its slot, or labels.maxWidth when that's narrower.
          const cap = options.labels?.maxWidth;
          const room = Math.min(band * labelStep - 6, cap && cap > 0 ? cap : Infinity);
          if (wide > room && room > 0) {
            // Text width grows with its size: scale it, then check (kerning
            // and rounding) and step down a px until it fits.
            let px = Math.max(floor, Math.floor((size * room) / wide));
            this.shrunkFont = px;
            while (px > floor && widestText(renderer, texts, this.labelStyle()) > room) this.shrunkFont = --px;
          }
        }
        const style = this.labelStyle();
        const widest = widestText(renderer, ticks.map((t) => this.labelText(scale, t)), style);
        if (options.labels?.rotation === undefined) {
          const candidates = options.labels?.autoRotation ?? [0];
          labelRotation =
            candidates.find((rotation) => {
              const rad = (Math.abs(rotation) * Math.PI) / 180;
              const projected =
                Math.cos(rad) * widest +
                Math.sin(rad) * (parseFloat(style["font-size"] ?? "11") || 11);
              return projected + 6 <= band * labelStep;
            }) ?? candidates[candidates.length - 1] ?? 0;
        }
        const rad = (Math.abs(labelRotation) * Math.PI) / 180;
        const projected =
          Math.cos(rad) * widest +
          Math.sin(rad) * (parseFloat(style["font-size"] ?? "11") || 11);
        if (projected + 6 > band * labelStep) {
          const requestedStep = labelStep;
          labelStep = Math.ceil((projected + 6) / band);
          // Unrotated labels are truncated to their slot ("Savi…") rather
          // than thinned, so every category keeps its initial characters.
          // Only when a slot can't hold even two of them (a lone "…" reads
          // worse than a gap) are labels thinned -- to the smallest step
          // whose slot can, truncating those too, instead of a step wide
          // enough for the longest label in full. The slot is the full tick
          // spacing, not the (padded) bar band.
          if (labelRotation === 0 && options.labels?.overflow !== 'hide') {
            const spacing = Math.abs((scale as CategoryScale).fullStep());
            const minSlot = renderer.measureText('Ab…', style).width;
            const step = Math.max(requestedStep, Math.ceil((minSlot + 6) / spacing));
            if (step < labelStep) {
              labelStep = step;
              this.fitWidth = spacing * step - 6;
            }
          }
        }
      }
    }

    // Down a vertical category axis (horizontal bars) labels closer than
    // their letters are tall (about 80% of the font size) sit on one
    // another: draw every Nth instead.
    if (isCategory && labelsEnabled && !this.horizontal && options.labels?.step === undefined) {
      const spacing = Math.abs((scale as CategoryScale).fullStep());
      const tall = 0.8 * (parseFloat(this.labelStyle()["font-size"] ?? "11") || 11);
      if (spacing > 0 && spacing < tall) labelStep = Math.ceil(tall / spacing);
    }

    // Minor grid lines sit below the major grid. They are deliberately opt-in
    // via `minorTickInterval` and only apply to continuous scales.
    const minorGridWidth = options.minorGridLineWidth ?? 1;
    if (
      this.cfg.grid &&
      !isCategory &&
      options.minorTickInterval !== undefined &&
      minorGridWidth > 0
    ) {
      const minorColor = options.minorGridLineColor ?? gridColor;
      const minorDash = options.minorGridLineDashStyle ?? '2 2';
      for (const pos of minorGridPositions(scale, options.minorTickInterval)) {
        this.drawGridLine(
          group,
          pos,
          minorColor,
          minorGridWidth,
          minorDash,
          'facet-minor-gridline',
        );
      }
    }
    // Minor tick marks, half as long, where the minor grid lines would be
    // (with `minorTicks`, on the axis even without minor grid lines).
    if (!isCategory && options.minorTicks && options.ticks !== false && options.minorTickInterval !== undefined) {
      for (const pos of minorGridPositions(scale, options.minorTickInterval)) {
        this.drawTick(group, pos, axisColor, 2.5);
      }
    }

    // Category ticks closer than 3px merge into a solid bar: they're drawn
    // only where a label is (or every few px), not one per category.
    let tickStep = 1;
    if (isCategory) {
      const spacing = Math.abs((scale as CategoryScale).fullStep());
      if (spacing > 0 && spacing < 3) tickStep = labelStep > 1 ? labelStep : Math.ceil(3 / spacing);
    }

    ticks.forEach((tick, i) => {
      const pos = scale.scale(tick);

      // Gridline across the plot — skipped for category centres unless the
      // caller explicitly set `gridLineWidth` (a category scale never gets
      // "nice" numeric ticks to derive a default from, so it stays opt-in).
      // On a category axis placed 'between', the lines run between
      // neighbouring categories instead, none before the first.
      const between = isCategory && options.gridLinePlacement === 'between';
      if (
        this.cfg.grid &&
        gridWidth > 0 &&
        (!isCategory || options.gridLineWidth) &&
        !(between && i === 0)
      ) {
        this.drawGridLine(
          group,
          between ? pos - (scale as CategoryScale).fullStep() / 2 : pos,
          gridColor,
          gridWidth,
          options.gridLineDashStyle,
          'facet-gridline',
        );
      }

      // Tick mark.
      if (options.ticks !== false && i % tickStep === 0) this.drawTick(group, pos, axisColor);

      // Label.
      if (labelsEnabled && labelShown(i, labelStep, ticks.length, isCategory && !!options.labels?.keepLast)) {
        this.drawLabel(
          group,
          pos,
          this.labelText(scale, tick),
          options,
          labelRotation,
          isCategory ? String(tick) : undefined,
          i,
        );
      }
    });

    // A dotted line at zero across the plot, when the axis runs through it.
    const zero = options.zeroLine;
    if (zero && !isCategory && 'domain' in scale) {
      const [d0, d1] = (scale as unknown as { domain: [number, number] }).domain;
      if (Math.min(d0, d1) < 0 && Math.max(d0, d1) > 0) {
        const z = typeof zero === 'object' ? zero : {};
        this.drawGridLine(group, scale.scale(0), z.color ?? THEME.axis.lineColor, z.width ?? 1, z.dashStyle ?? '2 3', 'facet-zero-line');
      }
    }

    // Plot lines drawn above the grid (and above bands) — but still below
    // the series, which paint after the whole axis layer. Lines flagged
    // `zIndex: 'above'` are skipped here; `renderAbove` draws those instead.
    this.drawPlotLines(group, 'below');

    const titles: SVGElement[] = [];
    if (options.title?.text && options.title.enabled !== false) {
      const title = this.drawTitle(group, options.title.text);
      titles.push(title);
      if (options.title.subtitle) titles.push(this.drawSubtitle(group, title, options.title.subtitle));
    }
    markAxisParts(group, options.id ?? this.cfg.id, this.cfg.instance, titles);
  }

  /**
   * Re-draws only the `zIndex: 'above'` plotLines, into a group the caller
   * appends after the series so they paint on top of the data instead of
   * under it. No-op (and no group created) when there are none.
   */
  renderAbove(parent: SVGGElement): void {
    const { options, position, renderer } = this.cfg;
    if (options.enabled === false) return;
    const above = (l: { zIndex?: string }) => l.zIndex === 'above';
    if (!(options.plotLines ?? []).some(above) && !(options.plotBands ?? []).some(above)) return;
    const group = renderer.group({ class: `facet-axis-above facet-axis-${position}` }, parent);
    this.drawPlotBands(group, 'above');
    this.drawPlotLines(group, 'above');
    markAxisParts(group, options.id ?? this.cfg.id, this.cfg.instance);
    // Only its bands and lines answer clicks; the group itself is no axis.
    group.removeAttribute('data-fv-kind');
  }

  /** Fill every other full category step across the plot area. */
  private drawAlternateCategoryBands(g: SVGGElement): void {
    const { renderer, scale, plot, options } = this.cfg;
    if (
      !(scale instanceof CategoryScale) ||
      typeof options.alternateGridColor !== "string"
    )
      return;

    const halfStep = Math.abs(scale.fullStep()) / 2;
    scale.ticks().forEach((tick, index) => {
      // The chart background is the first colour; the configured alternate
      // colour starts on the second category.
      if (index % 2 === 0) return;
      const centre = scale.scale(tick);
      const rect = this.horizontal
        ? {
            x: Math.max(plot.x, centre - halfStep),
            y: plot.y,
            width:
              Math.min(plot.x + plot.width, centre + halfStep) -
              Math.max(plot.x, centre - halfStep),
            height: plot.height,
          }
        : {
            x: plot.x,
            y: Math.max(plot.y, centre - halfStep),
            width: plot.width,
            height:
              Math.min(plot.y + plot.height, centre + halfStep) -
              Math.max(plot.y, centre - halfStep),
          };
      renderer.create(
        "rect",
        {
          ...rect,
          fill: options.alternateGridColor,
          stroke: "none",
          class: "facet-alternate-grid-band",
        },
        g,
      );
    });
  }

  /**
   * The pixel extent, along the other axis, of the categories in `group`
   * (less `padding` of a step at each end): undefined without a group (the
   * whole plot), null when none match.
   */
  private crossExtent(group: Array<number | string> | undefined, padding = 0): [number, number] | null | undefined {
    const cross = this.cfg.cross;
    if (!group || !(cross instanceof CategoryScale)) return undefined;
    const want = group.map(String);
    const at: number[] = [];
    for (const tick of cross.ticks()) {
      const parts = String(tick).split('\u0000');
      if (want.length <= parts.length && want.every((v, i) => parts[i] === v)) at.push(cross.scale(tick));
    }
    if (!at.length) return null;
    const half = Math.abs(cross.fullStep()) / 2;
    const pad = Math.abs(cross.fullStep()) * Math.min(Math.max(padding, 0), 0.5);
    return [Math.min(...at) - half + pad, Math.max(...at) + half - pad];
  }

  /** The plot's span along the other axis, or a group's part of it. */
  private crossSpan(group: Array<number | string> | undefined, padding?: number): [number, number] | null {
    const { plot } = this.cfg;
    const ext = this.crossExtent(group, padding);
    if (ext === null) return null;
    // A horizontal axis draws its lines up the plot, so they span its height.
    const [lo, hi] = this.horizontal ? [plot.y, plot.y + plot.height] : [plot.x, plot.x + plot.width];
    return ext ? [Math.max(lo, ext[0]), Math.min(hi, ext[1])] : [lo, hi];
  }

  /** Shaded bands spanning an axis interval (horizontal or vertical). */
  private drawPlotBands(g: SVGGElement, which: 'above' | 'below'): void {
    const { renderer, scale } = this.cfg;
    for (const band of this.cfg.options.plotBands ?? []) {
      if ((band.zIndex === 'above' ? 'above' : 'below') !== which) continue;
      const span = this.crossSpan(band.group, band.groupPadding);
      if (!span || span[1] <= span[0]) continue;
      const p0 = scale.scale(band.from);
      const p1 = scale.scale(band.to);
      const rect = this.horizontal
        ? { x: Math.min(p0, p1), y: span[0], width: Math.abs(p1 - p0), height: span[1] - span[0] }
        : { x: span[0], y: Math.min(p0, p1), width: span[1] - span[0], height: Math.abs(p1 - p0) };
      renderer.create('rect', {
        ...rect,
        fill: band.color ?? 'rgba(70,130,180,0.12)',
        stroke: band.borderColor ?? 'none',
        'stroke-width': band.borderColor ? (band.borderWidth ?? 1) : undefined,
        class: 'facet-plotband',
      }, g);
      if (band.whiskers) this.drawWhiskers(g, band, span, [p0, p1]);
      if (band.label?.text) {
        const align = band.label.align ?? 'left';
        const x = align === 'center'
          ? rect.x + rect.width / 2
          : align === 'right'
            ? rect.x + rect.width - 4
            : rect.x + 4;
        renderer.text(band.label.text, x, rect.y + 12, {
          ...FONTS.axisLabel,
          fill: band.label.color ?? '#666',
          'text-anchor': align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start',
        }, g);
      }
    }
  }

  /** A band's whiskers: a stem from each end of the band out to its value,
   * along the band's middle, capped half as wide as the band. */
  private drawWhiskers(g: SVGGElement, band: PlotBandOptions, span: [number, number], ends: [number, number]): void {
    const { renderer, scale } = this.cfg;
    const mid = (span[0] + span[1]) / 2;
    const cap = (span[1] - span[0]) / 4;
    const [lo, hi] = [Math.min(...ends), Math.max(...ends)];
    const stroke = band.borderColor ?? band.color ?? '#666';
    const attrs = { stroke, 'stroke-width': band.borderWidth ?? 1, class: 'facet-plotband-whisker' };
    for (const v of band.whiskers!) {
      const p = scale.scale(v);
      if (!Number.isFinite(p)) continue;
      // The band edge nearer to the whisker's end.
      const from = Math.abs(p - lo) < Math.abs(p - hi) ? lo : hi;
      if (p >= lo && p <= hi) continue;
      const line = (a: [number, number], b: [number, number]) =>
        this.horizontal
          ? renderer.create('line', { x1: a[1], y1: a[0], x2: b[1], y2: b[0], ...attrs }, g)
          : renderer.create('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...attrs }, g);
      line([mid, from], [mid, p]);
      line([mid - cap, p], [mid + cap, p]);
    }
  }

  /**
   * Reference lines at fixed axis values (horizontal or vertical). `which`
   * selects the subset to draw: lines default to `'below'` (drawn as part
   * of the axis, under the series) unless `zIndex: 'above'` is set.
   */
  private drawPlotLines(g: SVGGElement, which: 'above' | 'below'): void {
    const { renderer, scale, plot } = this.cfg;
    for (const line of this.cfg.options.plotLines ?? []) {
      if ((line.zIndex === 'above' ? 'above' : 'below') !== which) continue;
      const span = this.crossSpan(line.group, line.groupPadding);
      if (!span || span[1] <= span[0]) continue;
      const pos = scale.scale(line.value);
      const coords = this.horizontal
        ? { x1: pos, y1: span[0], x2: pos, y2: span[1] }
        : { x1: span[0], y1: pos, x2: span[1], y2: pos };
      renderer.create('line', {
        ...coords,
        stroke: line.color ?? '#e63946',
        'stroke-width': line.width ?? 1.5,
        'stroke-dasharray': line.dashStyle ?? undefined,
        class: 'facet-plotline',
      }, g);
      if (line.label?.text) {
        // Clamp the label to the plot's bounds instead of letting it run off
        // the edge. `align` picks the horizontal position along the line;
        // `verticalAlign` ('above'/'below', default 'above') picks which
        // side of the line the label hugs — for a vertical (x-axis) line,
        // which has no "above/below the line", it instead means near the
        // top/bottom of the plot.
        const estW = line.label.text.length * 6.2 + 6;
        const vAlign = line.label.verticalAlign ?? 'above';
        let lx: number, ly: number, anchor: 'start' | 'middle' | 'end';
        if (this.horizontal) {
          const align = line.label.align;
          if (align === 'left') {
            lx = pos - 4;
            anchor = 'end';
          } else if (align === 'right') {
            lx = pos + 4;
            anchor = 'start';
          } else if (align === 'center') {
            lx = pos;
            anchor = 'middle';
          } else {
            // No explicit side: flip to whichever has room.
            const fitsRight = pos + 4 + estW <= plot.x + plot.width;
            if (fitsRight) {
              lx = pos + 4;
              anchor = 'start';
            } else {
              lx = Math.max(plot.x + estW, pos - 4);
              anchor = 'end';
            }
          }
          ly = vAlign === 'below' ? span[1] - 6 : span[0] + 12;
        } else {
          const align = line.label.align ?? 'right';
          if (align === 'left') {
            lx = span[0] + 4;
            anchor = 'start';
          } else if (align === 'center') {
            lx = (span[0] + span[1]) / 2;
            anchor = 'middle';
          } else {
            lx = span[1] - 4;
            anchor = 'end';
          }
          const target = vAlign === 'below' ? pos + 14 : pos - 4;
          ly = Math.max(plot.y + 10, Math.min(plot.y + plot.height - 4, target));
        }
        renderer.text(line.label.text, lx, ly, {
          ...FONTS.axisLabel,
          fill: line.label.color ?? line.color ?? '#e63946',
          'text-anchor': anchor,
        }, g);
      }
    }
  }

  private labelText(scale: Scale, tick: number | string): string {
    const opts = this.cfg.options.labels;
    if (opts?.formatter) return opts.formatter(tick);
    const base = scale.tickLabel(tick);
    // Pass the raw numeric tick so format specs (`{value:,.0f}`) apply on value
    // axes; category ticks stay as their label string.
    if (opts?.format) return formatString(opts.format, { value: typeof tick === 'number' ? tick : base });
    return base;
  }

  private axisLineCoords(): { x1: number; y1: number; x2: number; y2: number } {
    const { plot, position } = this.cfg;
    switch (position) {
      case 'bottom':
        return { x1: plot.x, y1: plot.y + plot.height, x2: plot.x + plot.width, y2: plot.y + plot.height };
      case 'top':
        return { x1: plot.x, y1: plot.y, x2: plot.x + plot.width, y2: plot.y };
      case 'left':
        return { x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.height };
      case 'right':
        return { x1: plot.x + plot.width, y1: plot.y, x2: plot.x + plot.width, y2: plot.y + plot.height };
    }
  }

  private drawGridLine(
    g: SVGGElement,
    pos: number,
    color: string,
    width: number,
    dashStyle?: string,
    className?: string,
  ): void {
    const { renderer, plot } = this.cfg;
    const attrs = {
      stroke: color,
      'stroke-width': width,
      'stroke-dasharray': dashStyle,
      class: className,
    };
    if (this.horizontal) {
      renderer.create('line', {
        x1: pos,
        y1: plot.y,
        x2: pos,
        y2: plot.y + plot.height,
        ...attrs,
      }, g);
    } else {
      renderer.create('line', {
        x1: plot.x,
        y1: pos,
        x2: plot.x + plot.width,
        y2: pos,
        ...attrs,
      }, g);
    }
  }

  private drawTick(g: SVGGElement, pos: number, color: string, len?: number): void {
    const { renderer, plot, position, options } = this.cfg;
    // Its length (no longer than leaves the labels clear, outside), color,
    // and side: outside the plot (default) or inside it.
    const full = Math.min(Math.max(options.tickLength ?? LAYOUT.tickLength, 1), options.tickPosition === 'inside' ? 20 : LAYOUT.tickLength + 3);
    const l = len == null ? full : Math.max(1, Math.min(len, full / 2));
    const d = options.tickPosition === 'inside' ? -l : l;
    const attrs = { stroke: options.tickColor ?? color };
    switch (position) {
      case 'bottom':
        renderer.create('line', { x1: pos, y1: plot.y + plot.height, x2: pos, y2: plot.y + plot.height + d, ...attrs }, g);
        break;
      case 'top':
        renderer.create('line', { x1: pos, y1: plot.y, x2: pos, y2: plot.y - d, ...attrs }, g);
        break;
      case 'left':
        renderer.create('line', { x1: plot.x - d, y1: pos, x2: plot.x, y2: pos, ...attrs }, g);
        break;
      case 'right':
        renderer.create('line', { x1: plot.x + plot.width, y1: pos, x2: plot.x + plot.width + d, y2: pos, ...attrs }, g);
        break;
    }
  }

  private labelStyle(): Record<string, string> {
    // FONTS.axisLabel is already scaled to this chart's size (applyTheme, in
    // chart.ts's render()); a caller's own `labels.style.font-size` still
    // wins verbatim over that default.
    const customStyle = sanitizeStyle(this.cfg.options.labels?.style);
    return { ...FONTS.axisLabel, ...customStyle, ...(this.shrunkFont != null ? { "font-size": `${this.shrunkFont}px` } : {}) };
  }

  private fitLabel(text: string, style: Record<string, string>): string | undefined {
    const configured = this.cfg.options.labels?.maxWidth;
    const maxWidth =
      configured && this.fitWidth !== undefined
        ? Math.min(configured, this.fitWidth)
        : (configured || this.fitWidth);
    if (!maxWidth || this.cfg.renderer.measureText(text, style).width <= maxWidth)
      return text;
    if (this.cfg.options.labels?.overflow === "hide") return undefined;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const candidate = `${text.slice(0, mid)}…`;
      if (this.cfg.renderer.measureText(candidate, style).width <= maxWidth)
        lo = mid;
      else hi = mid - 1;
    }
    return lo ? `${text.slice(0, lo)}…` : undefined;
  }

  private drawLabel(
    g: SVGGElement,
    pos: number,
    rawText: string,
    options: AxisOptions,
    resolvedRotation?: number,
    /** A category axis's category: canvas events on the label carry it as `path`. */
    category?: string,
    /** Its index on a category axis (labels.subLabel). */
    index?: number,
  ): void {
    const { renderer, plot, position } = this.cfg;
    const style = this.labelStyle();
    const rotation = resolvedRotation ?? options.labels?.rotation ?? 0;
    // A sub label that replaces the label (labels.subLabel `replace`): the
    // label's own text isn't drawn; its lines take the label's place.
    const sideways = position === 'bottom' || position === 'left';
    const sub = category !== undefined && sideways && !rotation ? options.labels?.subLabel?.(category, index ?? 0) : undefined;
    const replaced = !!(sub?.replace && sub.text);
    const lines = !replaced && options.labels?.wrap && position === 'bottom' && !rotation ? this.wrapLabel(rawText, style) : undefined;
    const text = replaced ? '' : lines ? lines[0] : this.fitLabel(rawText, style);
    if (text === undefined) return;
    const offset = this.labelOffset;
    let x = 0;
    let y = 0;
    let anchor = 'middle';
    let baseline = 'middle';

    switch (position) {
      case 'bottom':
        x = pos;
        // Rotated labels pivot from a point right below the tick; unrotated ones
        // hang from their top edge.
        y =
          plot.y +
          plot.height +
          LAYOUT.tickLength +
          (rotation ? 8 : 7) +
          offset;
        baseline = rotation ? 'middle' : 'hanging';
        // Anchor the tick-side end of the label at the tick so it reads cleanly.
        anchor = rotation ? (rotation < 0 ? 'end' : 'start') : 'middle';
        break;
      case 'top':
        x = pos;
        y = plot.y - LAYOUT.tickLength - (rotation ? 8 : 6) - offset;
        anchor = rotation ? (rotation < 0 ? 'start' : 'end') : 'middle';
        break;
      case 'left':
        x = plot.x - LAYOUT.tickLength - 4 - offset;
        y = pos;
        anchor = 'end';
        break;
      case 'right':
        x = plot.x + plot.width + LAYOUT.tickLength + 4 + offset;
        y = pos;
        anchor = 'start';
        break;
    }
    // labels.align: along the bottom, where the label sits in its
    // category's slot; up the side, in the labels' column.
    const alignTo = category !== undefined && !rotation ? options.labels?.align : undefined;
    if (alignTo && alignTo !== 'center' && position === 'bottom') {
      const half = (this.fitWidth ?? this.slotWidth ?? 0) / 2;
      x = alignTo === 'left' ? pos - half : pos + half;
      anchor = alignTo === 'left' ? 'start' : 'end';
    } else if (alignTo && alignTo !== 'right' && position === 'left') {
      const w = (this.sideWidth ??= this.labelExtent());
      x = alignTo === 'left' ? x - w : x - w / 2;
      anchor = alignTo === 'left' ? 'start' : 'middle';
    }
    // labels.verticalAlign, up the side: the label at the top, middle or
    // bottom of its category's slot (with lines under it, they move along).
    const place = position === 'left' && category !== undefined ? options.labels?.verticalAlign : undefined;
    const slotH = this.slotHeight ?? 0;
    const labelFont = parseFloat(style['font-size'] ?? '') || 12;
    if (place && place !== 'middle' && slotH) {
      const h = Math.round(labelFont * 1.2);
      y = place === 'top' ? pos - slotH / 2 + h / 2 + 2 : pos + slotH / 2 - h / 2 - 2;
    }

    const el = renderer.text(text, x, y, {
      'text-anchor': anchor,
      'dominant-baseline': baseline,
      ...style,
    }, g);
    if (lines) {
      // Two lines: the first as drawn, the second its own text under it.
      // Not tspans: WebKit doesn't carry the hanging baseline into them, so
      // the first line would rise over the axis.
      const size = parseFloat(style['font-size'] ?? '') || 12;
      const second = renderer.text(lines[1], x, y + size * 1.15, {
        'text-anchor': anchor,
        'dominant-baseline': baseline,
        ...style,
      }, g);
      if (category !== undefined) {
        second.classList.add('facet-axis-label');
        second.setAttribute('data-fv-path', category);
      }
    }
    if (rotation) el.setAttribute('transform', `rotate(${rotation} ${x} ${y})`);
    if (category !== undefined) {
      el.classList.add('facet-axis-label');
      el.setAttribute('data-fv-path', category);
    }
    // Lines of their own under the label (labels.subLabel), in their
    // colour: along the bottom, or (bars) under the label up the side, the
    // label moved up to make room. Line breaks in the text start new lines,
    // aligned with each other as `align` says.
    if (sub?.text) {
      const size = parseFloat(style['font-size'] ?? '') || 12;
      // A sub label with its own style (`ownStyle`) starts from the theme's
      // axis label font, not the caller's label style (size, colour, weight,
      // italics set for the labels don't reach it).
      const base: Record<string, string> = sub.ownStyle && !replaced ? { ...FONTS.axisLabel } : style;
      const subStyle: Record<string, string> = {
        ...base,
        'font-weight': sub.weight ?? (replaced ? (style['font-weight'] ?? 'normal') : '600'),
        ...(sub.size ? { 'font-size': `${sub.size}px` } : {}),
        ...(sub.color ? { fill: sub.color } : {}),
      };
      const subSize = sub.size ?? (parseFloat(base['font-size'] ?? '') || size);
      const subH = subLineHeight(subSize);
      const subLines = richLines(sub.text).slice(0, MAX_SUB_LINES);
      const n = subLines.length;
      let sx = x;
      let sy = replaced ? y : y + size * 1.15 * (lines ? 2 : 1);
      if (position === 'left') {
        // The label and its lines, centred on the tick together.
        const top = y - ((replaced ? n - 1 : n) * subH) / 2;
        el.setAttribute('y', String(top));
        sy = replaced ? top : top + subH;
        sx = x;
      }
      const tip = (on: SVGElement) => {
        const t = renderer.create('title', {}, on);
        t.textContent = `${rawText}\n${plainText(sub.text)}`;
      };
      const slotW = this.fitWidth ?? this.slotWidth;
      // Up the side: the room the label and its lines need, at their real
      // heights, against the category's slot.
      // As many lines as fit beside the label; the rest on hover, a dot
      // when not even one fits.
      let sideFit = subLines.length;
      if (position === 'left' && this.slotHeight !== undefined) {
        let used = replaced ? 0 : Math.round(size * 1.2);
        sideFit = 0;
        for (const l of subLines) {
          used += subLineHeight(Math.max(subSize, ...runsOf(l).map((r) => r.size ?? 0)));
          if (used > this.slotHeight) break;
          sideFit++;
        }
        if (replaced) sideFit = Math.max(1, sideFit);
      }
      const crowded = !replaced && sub.dotWhenCrowded && (position === 'bottom' ? slotW !== undefined && slotW < 60 : sideFit === 0);
      if (crowded) {
        const r = 2.5;
        const cy = position === 'bottom' ? sy + subSize / 2 : y;
        const cx = position === 'bottom' ? sx : sx + 6;
        if (position === 'left') el.setAttribute('y', String(y));
        const dot = renderer.create('circle', { cx, cy, r, fill: sub.color ?? style.fill ?? '#666' }, g);
        dot.classList.add('facet-axis-label', 'facet-axis-sublabel', 'facet-axis-sublabel-dot');
        dot.setAttribute('data-fv-path', category!);
        tip(dot);
      } else {
        const configured = options.labels?.maxWidth;
        const room = position === 'bottom' ? (configured && slotW ? Math.min(configured, slotW) : configured || slotW) : configured;
        /** A line cut by its words to the room, runs kept (rich-text.ts). */
        const fit = (text: string) => {
          if (!room || renderer.measureText(text, subStyle).width <= room) return text;
          let lo = 0;
          let hi = plainText(text).length;
          while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            if (renderer.measureText(richSlice(text, mid), subStyle).width <= room) lo = mid;
            else hi = mid - 1;
          }
          return lo ? richSlice(text, lo) : '…';
        };
        // A written label where the bars are too narrow for its lines: its
        // first line alone, the rest on hover.
        const narrow = replaced && position === 'bottom' && slotW !== undefined && slotW < 60 && n > 1;
        const fitted = (narrow ? subLines.slice(0, 1) : subLines.slice(0, sideFit)).map(fit);
        const cut = narrow || fitted.length < n || fitted.some((t, i) => t !== subLines[i]) || richLines(sub.text).length > n;
        // Lines aligned with each other: their block sits where one line would.
        const widths = fitted.map((t) => renderer.measureText(t, subStyle).width);
        const block = Math.max(0, ...widths);
        const start = anchor === 'middle' ? sx - block / 2 : anchor === 'end' ? sx - block : sx;
        /** A line's alignment in the block: its own (`aligns`), else the label's. */
        const alignOf = (i: number) => sub.aligns?.[i] ?? sub.align ?? alignTo ?? (position === 'left' ? 'right' : 'center');
        const xOf = (i: number) => (alignOf(i) === 'left' ? start : alignOf(i) === 'right' ? start + block : start + block / 2);
        const anchorOf = (i: number) => (alignOf(i) === 'left' ? 'start' : alignOf(i) === 'right' ? 'end' : 'middle');
        const several = fitted.length > 1;
        // Each line as tall as its biggest text (a run's own size).
        const heights = fitted.map((t) => subLineHeight(Math.max(subSize, ...runsOf(t).map((r) => r.size ?? 0))));
        // Up the side: the label and its lines stacked by their real heights
        // (the label's own size, each line's biggest text), centred on the
        // tick together, so a big label and its lines don't overlap.
        let ly = sy;
        if (position === 'left') {
          const labelH = replaced ? 0 : Math.round(size * 1.2);
          const total = labelH + heights.reduce((a, h) => a + h, 0);
          // The block at the slot's top, middle or bottom (labels.verticalAlign).
          const top = place === 'top' && slotH ? pos - slotH / 2 + 2 : place === 'bottom' && slotH ? pos + slotH / 2 - total - 2 : pos - total / 2;
          if (!replaced) el.setAttribute('y', String(top + labelH / 2));
          ly = top + labelH + heights[0] / 2;
        }
        fitted.forEach((t, i) => {
          if (i > 0) ly += position === 'left' ? (heights[i - 1] + heights[i]) / 2 : heights[i - 1];
          const line = renderer.text(t, several ? xOf(i) : sx, ly, {
            'text-anchor': several ? anchorOf(i) : anchor,
            'dominant-baseline': baseline,
            ...subStyle,
          }, g);
          line.classList.add('facet-axis-label', 'facet-axis-sublabel');
          line.setAttribute('data-fv-path', category!);
          if (cut) tip(line);
        });
      }
    }
  }

  /**
   * A label too wide for its slot on two lines, broken at the space that
   * leaves both lines fitting (the most even); none fits, it's cut short
   * as usual. Undefined when it fits on one line or can't be broken.
   */
  private wrapLabel(text: string, style: Record<string, string>): [string, string] | undefined {
    const room = this.fitWidth;
    const measure = (t: string) => this.cfg.renderer.measureText(t, style).width;
    if (!room || measure(text) <= room) return undefined;
    const words = text.split(' ');
    let best: [string, string] | undefined;
    let worst = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ');
      const b = words.slice(i).join(' ');
      const wider = Math.max(measure(a), measure(b));
      if (wider <= room && wider < worst) {
        best = [a, b];
        worst = wider;
      }
    }
    return best;
  }

  private drawTitle(g: SVGGElement, text: string): SVGTextElement {
    const { renderer, plot, position } = this.cfg;
    const style = {
      ...FONTS.axisTitle,
      ...sanitizeStyle(this.cfg.options.title?.style),
    };
    // Place the title just beyond the tick labels so the two never overlap,
    // regardless of how wide/tall the labels are.
    const labelsEnabled = this.cfg.options.labels?.enabled !== false;
    const gap = labelsEnabled
      ? this.labelExtent() + this.labelOffset
      : 0;
    const spacingScale = this.cfg.spacingScale ?? 1;
    const defaultMargin = this.horizontal
      ? LAYOUT.axisTitleGap * spacingScale
      : Math.max(LAYOUT.minSideTitleGap, LAYOUT.sideTitleGap * spacingScale);
    const margin = this.cfg.options.title?.margin ?? defaultMargin;
    const offset = this.cfg.options.title?.offset ?? 0;
    const align = this.cfg.options.title?.align ?? "center";
    const along = align === "start" ? 0 : align === "end" ? 1 : 0.5;
    if (this.horizontal) {
      const x = plot.x + plot.width * along;
      const y = position === 'bottom'
        ? plot.y + plot.height + LAYOUT.tickLength + gap + margin + offset + 8
        : plot.y - LAYOUT.tickLength - gap - margin - offset - 4;
      return renderer.text(text, x, y, {
        'text-anchor': align === "start" ? "start" : align === "end" ? "end" : "middle",
        ...style,
      }, g);
    } else {
      const x = position === 'left'
        ? plot.x - LAYOUT.tickLength - 4 - gap - margin - offset
        : plot.x + plot.width + LAYOUT.tickLength + 4 + gap + margin + offset;
      const y = plot.y + plot.height * along;
      const rot = position === 'left' ? -90 : 90;
      return renderer.text(text, x, y, {
        'text-anchor': align === "start" ? "start" : align === "end" ? "end" : "middle",
        transform: `rotate(${rot} ${x} ${y})`,
        ...style,
      }, g);
    }
  }

  /** The subtitle, one line beyond the title (farther from the plot), in the label font. */
  private drawSubtitle(g: SVGGElement, title: SVGTextElement, text: string): SVGTextElement {
    const { renderer, position } = this.cfg;
    const x = Number(title.getAttribute('x'));
    const y = Number(title.getAttribute('y'));
    const style = { ...FONTS.axisLabel, ...sanitizeStyle(this.cfg.options.title?.subtitleStyle) };
    const anchor = title.getAttribute('text-anchor') ?? 'middle';
    const step = SUBTITLE_LINE;
    if (position === 'bottom') return renderer.text(text, x, y + step, { 'text-anchor': anchor, ...style }, g);
    if (position === 'top') return renderer.text(text, x, y - step, { 'text-anchor': anchor, ...style }, g);
    const sx = position === 'left' ? x - step : x + step;
    const rot = position === 'left' ? -90 : 90;
    return renderer.text(text, sx, y, { 'text-anchor': anchor, transform: `rotate(${rot} ${sx} ${y})`, ...style }, g);
  }

  /**
   * Estimated size of the tick labels along the axis-title direction: the
   * widest label (px) for vertical axes, or the label height for horizontal
   * axes. Used to offset the title clear of the labels.
   */
  labelExtent(): number {
    const { scale, options } = this.cfg;
    const labelStyle = sanitizeStyle(options.labels?.style);
    if (this.shrunkFont != null) labelStyle['font-size'] = `${this.shrunkFont}px`;
    const fontPx = parseFloat(labelStyle['font-size'] ?? FONTS.axisLabel['font-size'] ?? '11') || 11;
    let widest = widestText(
      this.cfg.renderer,
      scale.ticks().map((t) => this.labelText(scale, t)),
      { ...FONTS.axisLabel, ...labelStyle },
    );
    // Up the side, lines beside the labels (labels.subLabel) are as wide as
    // they are: the axis title keeps clear of them too.
    const subFn = options.labels?.subLabel;
    if (!this.horizontal && subFn) {
      scale.ticks().forEach((t, i) => {
        const s = subFn(String(t), i);
        if (!s?.text) return;
        const base = s.ownStyle ? { ...FONTS.axisLabel } : { ...FONTS.axisLabel, ...labelStyle };
        const st = { ...base, 'font-weight': s.weight ?? '600', ...(s.size ? { 'font-size': `${s.size}px` } : {}) };
        for (const line of richLines(s.text)) widest = Math.max(widest, this.cfg.renderer.measureText(line, st).width);
      });
    }
    const maxW = options.labels?.maxWidth ? Math.min(widest, options.labels.maxWidth) : widest;
    const rot = options.labels?.rotation ?? 0;
    if (this.horizontal) {
      // Rotated labels take vertical room proportional to their width.
      if (rot) return Math.abs(Math.sin((rot * Math.PI) / 180)) * maxW + fontPx;
      // Lines under each label (labels.subLabel) take their room.
      const sub = this.cfg.position === 'bottom' ? subLabelHeight(options, fontPx, scale.ticks()) : 0;
      return fontPx + 2 + sub;
    }
    return maxW;
  }
}

/** Whether a thinned axis draws the label at `i`: every `step`th, and with
 * `keepLast` the last too, the one before it left out when within a step. */
export function labelShown(i: number, step: number, n: number, keepLast: boolean): boolean {
  const last = n - 1;
  if (keepLast && i === last) return true;
  if (i % step !== 0) return false;
  return !(keepLast && step > 1 && last % step !== 0 && last - i < step);
}

/** The most lines a sub label (labels.subLabel) draws. */
export const MAX_SUB_LINES = 4;

/** A sub label line's height at its font size. */
export const subLineHeight = (px: number): number => Math.round(px * 1.25);

/** The room lines under bottom labels (labels.subLabel) take: the most any
 * category has, at their size; none when no category has one. */
export function subLabelHeight(opts: AxisOptions, fontPx: number, categories?: readonly unknown[]): number {
  const fn = opts.labels?.subLabel;
  if (!fn) return 0;
  const cats = categories ?? (opts as { categories?: readonly unknown[] }).categories;
  // Categories not known yet: one line, as before.
  if (!cats?.length) return subLineHeight(fontPx);
  // Each category's lines, each as tall as its biggest text; a label
  // replaced by its lines gives its own line to the first.
  let room = 0;
  cats.forEach((c, i) => {
    const s = fn(String(c), i);
    if (!s?.text) return;
    const base = s.size ?? fontPx;
    const lines = richLines(s.text).slice(0, MAX_SUB_LINES);
    const total = lines.reduce((sum, l) => sum + subLineHeight(Math.max(base, ...runsOf(l).map((r) => r.size ?? 0))), 0);
    room = Math.max(room, s.replace ? total - Math.round(fontPx * 1.15) : total);
  });
  return Math.max(0, Math.round(room));
}
