/**
 * Renders the legend as SVG and reports item clicks so the chart can toggle
 * series (or slice) visibility.
 *
 * Two layouts:
 *   - `horizontal` — a wrapping row of swatch + label items (top or bottom).
 *   - `vertical`   — a stacked column of items (left or right side).
 */

import { plainText, richSlice } from './rich-text.js';
import type { Renderer } from './renderer.js';
import type { LegendOptions } from './options.js';
import { FONTS } from './defaults.js';
import { THEME } from './theme.js';
import { word } from './locale.js';
import { sanitizeStyle } from './utils.js';

export interface LegendItem {
  label: string;
  color: string;
  visible: boolean;
  /** Draw a gradient bar from `min` to `max` instead of a swatch. */
  scale?: { min: string; max: string; colors: string[]; zero?: number };
  /** A group's heading: its label alone, in bold, before the group's items. */
  heading?: boolean;
  /** A colour key's swatch: says what a colour means, toggles nothing. */
  key?: boolean;
  /** A colour scale tied to no series: shown only. */
  inert?: boolean;
}

export interface LegendConfig {
  renderer: Renderer;
  items: LegendItem[];
  options: LegendOptions;
  /** Bounding box the legend is laid out within. */
  x: number;
  y: number;
  width: number;
  height: number;
  layout: 'horizontal' | 'vertical';
  onToggle: (index: number) => void;
  /** Items that toggle something are announced as buttons, and take focus. */
  accessible?: { focusable: boolean };
}

const SWATCH = 12;
/** Gradient bar of a colour-scale item. */
const SCALE_BAR_WIDTH = 96;
const SCALE_BAR_HEIGHT = 10;
let scaleGradientId = 0;
const DEFAULT_SYMBOL_PADDING = 6;
const DEFAULT_ITEM_GAP = 18;
const DEFAULT_ROW_GAP = 6;
/**
 * The legacy legend layout used different content-side gaps for each
 * placement. Keep those values as contextual defaults while allowing callers
 * to replace them with `legend.margin`.
 */
const DEFAULT_TOP_MARGIN = 10;
const DEFAULT_BOTTOM_MARGIN = 22;
const DEFAULT_SIDE_MARGIN = 8;
/** Fixed leading inset that preserves the established top-legend baseline. */
export const TOP_LEGEND_INSET = 12;
/** Fallback used only when a canvas 2D context is unavailable. */
const CHAR_WIDTH_RATIO = 0.6;

let measureCtx: CanvasRenderingContext2D | null | undefined;

/** Measures a label's rendered width with the same font the legend actually
 * draws with, instead of a fixed characters-times-ratio guess -- labels
 * like "SUM(Sales)" are wider than average and would otherwise overlap the
 * next item. Falls back to the char-count estimate if canvas is unavailable. */
function measureLabelWidth(label: string, fontSize: number, fontFamily: string | undefined): number {
  if (measureCtx === undefined) {
    measureCtx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  }
  if (!measureCtx) return label.length * fontSize * CHAR_WIDTH_RATIO;
  measureCtx.font = `${fontSize}px ${fontFamily ?? 'sans-serif'}`;
  return measureCtx.measureText(label).width;
}

export type LegendPlacement = 'top' | 'bottom' | 'left' | 'right';

const nonNegative = (value: number | undefined, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : fallback;

export const legendPadding = (options: LegendOptions): number =>
  nonNegative(options.padding, 0);

export const legendMargin = (
  options: LegendOptions,
  placement: LegendPlacement,
  spacingScale = 1,
): number =>
  nonNegative(
    options.margin,
    (placement === 'top'
      ? DEFAULT_TOP_MARGIN
      : placement === 'bottom'
        ? DEFAULT_BOTTOM_MARGIN
        : DEFAULT_SIDE_MARGIN) * spacingScale,
  );

interface LegendMetrics {
  fontSize: number;
  fontFamily: string | undefined;
  lineHeight: number;
  rowHeight: number;
}

/** legend.itemNote: the gap before a note, and how long it may be. */
const NOTE_GAP = 6;
const NOTE_CHARS = 28;

export class Legend {
  constructor(private cfg: LegendConfig) {}

  private static metrics(options: LegendOptions): LegendMetrics {
    const style = sanitizeStyle(options.itemStyle);
    const fontSize = parseFloat(style['font-size'] ?? FONTS.legend['font-size'] ?? '12') || 12;
    const fontFamily = style['font-family'] ?? FONTS.legend['font-family'];
    const lineHeight = Math.max(SWATCH, fontSize * 1.2);
    return {
      fontSize,
      fontFamily,
      lineHeight,
      rowHeight: lineHeight + nonNegative(options.rowGap, DEFAULT_ROW_GAP),
    };
  }

  private static itemWidths(
    items: LegendItem[],
    options: LegendOptions,
  ): number[] {
    const { fontSize, fontFamily } = Legend.metrics(options);
    const symbolPadding = nonNegative(
      options.symbolPadding,
      DEFAULT_SYMBOL_PADDING,
    );
    const itemGap = nonNegative(options.itemGap, DEFAULT_ITEM_GAP);
    return items.map((it) => Legend.contentWidth(it, symbolPadding, fontSize, fontFamily, options) + itemGap);
  }

  /** An item's note (legend.itemNote), cut to NOTE_CHARS. */
  private static note(it: LegendItem, options: LegendOptions): { shown: string; full: string } | null {
    if (it.heading || it.scale || !options.itemNote) return null;
    const full = options.itemNote(it.label)?.trim();
    if (!full) return null;
    return { full: plainText(full), shown: plainText(full).length > NOTE_CHARS ? richSlice(full, NOTE_CHARS - 1) : full };
  }

  /** Width of an item without the gap after it. */
  private static contentWidth(
    it: LegendItem,
    symbolPadding: number,
    fontSize: number,
    fontFamily: string | undefined,
    options?: LegendOptions,
  ): number {
    const text = (t: string) => measureLabelWidth(t, fontSize, fontFamily);
    if (it.heading) return text(it.label);
    const note = options ? Legend.note(it, options) : null;
    if (!it.scale) return SWATCH + symbolPadding + text(it.label) + (note ? NOTE_GAP + measureLabelWidth(plainText(note.shown), fontSize - 1, fontFamily) : 0);
    return (it.label ? text(it.label) + symbolPadding * 2 : 0) +
      text(it.scale.min) + symbolPadding + SCALE_BAR_WIDTH + symbolPadding + text(it.scale.max);
  }

  private static rows(
    items: LegendItem[],
    width: number,
    options: LegendOptions,
  ): number[][] {
    const rows: number[][] = [[]];
    let rowWidth = 0;
    Legend.itemWidths(items, options).forEach((itemWidth, index) => {
      if (rowWidth + itemWidth > width && rows[rows.length - 1].length) {
        rows.push([]);
        rowWidth = 0;
      }
      rows[rows.length - 1].push(index);
      rowWidth += itemWidth;
    });
    return rows;
  }

  /** Height needed for a wrapping horizontal legend. */
  static horizontalHeight(
    items: LegendItem[],
    width: number,
    options: LegendOptions,
    placement: LegendPlacement,
    spacingScale = 1,
  ): number {
    const padding = legendPadding(options);
    const contentWidth = Math.max(0, width - padding * 2);
    const inset = placement === 'top' ? TOP_LEGEND_INSET : 0;
    return inset +
      legendMargin(options, placement, spacingScale) +
      padding * 2 +
      Legend.rows(items, contentWidth, options).length *
        Legend.metrics(options).rowHeight;
  }

  /** Estimated width of a vertical legend (for space reservation): one
   * column, or as many as its items need to fit `height`, up to `maxWidth`. */
  static verticalWidth(
    items: LegendItem[],
    options: LegendOptions,
    placement: LegendPlacement,
    spacingScale = 1,
    height = Infinity,
    maxWidth = Infinity,
  ): number {
    const { columns, columnWidth } = Legend.columns(items, options, height, maxWidth);
    return columns * columnWidth + (columns - 1) * DEFAULT_ITEM_GAP +
      legendPadding(options) * 2 +
      legendMargin(options, placement, spacingScale);
  }

  /** A vertical legend's columns: how many rows fit `height`, how many
   * columns that takes (as many as fit `maxWidth`), and each one's width. */
  private static columns(
    items: LegendItem[],
    options: LegendOptions,
    height: number,
    maxWidth: number,
  ): { columns: number; rows: number; columnWidth: number } {
    const { fontSize, fontFamily, rowHeight } = Legend.metrics(options);
    const symbolPadding = nonNegative(options.symbolPadding, DEFAULT_SYMBOL_PADDING);
    const columnWidth = items.reduce(
      (m, it) => Math.max(m, Legend.contentWidth(it, symbolPadding, fontSize, fontFamily, options)),
      0,
    );
    const inner = height - legendPadding(options) * 2;
    const rows = Number.isFinite(inner) ? Math.max(1, Math.floor((inner + nonNegative(options.rowGap, DEFAULT_ROW_GAP)) / rowHeight)) : items.length;
    const fit = Number.isFinite(maxWidth) ? Math.max(1, Math.floor((maxWidth + DEFAULT_ITEM_GAP) / (columnWidth + DEFAULT_ITEM_GAP))) : Infinity;
    const columns = Math.max(1, Math.min(Math.ceil(items.length / rows), fit));
    return { columns, rows, columnWidth };
  }

  render(parent: SVGGElement): void {
    if (this.cfg.options.enabled === false || !this.cfg.items.length) return;
    const g = this.cfg.renderer.group({ class: 'facet-legend' }, parent);
    if (this.cfg.layout === 'vertical') this.renderVertical(g);
    else this.renderHorizontal(g);
  }

  private drawItem(g: SVGGElement, it: LegendItem, index: number, x: number, y: number): void {
    const { renderer, onToggle } = this.cfg;
    const itemStyle = sanitizeStyle(this.cfg.options.itemStyle);
    const symbolPadding = nonNegative(
      this.cfg.options.symbolPadding,
      DEFAULT_SYMBOL_PADDING,
    );
    const { lineHeight } = Legend.metrics(this.cfg.options);
    const visibleFill = itemStyle.fill ?? FONTS.legend.fill;
    const visibleTextDecoration = itemStyle['text-decoration'] ?? 'none';
    const centerY = y + lineHeight / 2;
    if (it.heading) {
      const heading = renderer.text(it.label, x, centerY, {
        ...FONTS.legend,
        ...itemStyle,
        fill: visibleFill,
        'font-weight': 'bold',
        'dominant-baseline': itemStyle['dominant-baseline'] ?? 'middle',
      }, renderer.group({ class: 'facet-legend-heading' }, g));
      heading.style.userSelect = 'none';
      return;
    }
    const item = renderer.group({ class: 'facet-legend-item', style: 'cursor:pointer', 'data-fv-path': it.label }, g);
    item.addEventListener('click', () => onToggle(index));
    if (this.cfg.accessible && !it.key && !it.inert) {
      // Named by its own text; pressed while what it stands for is shown.
      item.setAttribute('role', 'button');
      item.setAttribute('aria-pressed', String(it.visible));
      if (this.cfg.accessible.focusable) {
        item.setAttribute('tabindex', '0');
        item.addEventListener('keydown', (e: KeyboardEvent) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          if (!e.repeat) onToggle(index);
        });
      }
    }
    const textAttrs = {
      ...FONTS.legend,
      ...itemStyle,
      fill: it.visible ? visibleFill : THEME.legend.hiddenColor,
      'text-decoration': it.visible ? visibleTextDecoration : 'line-through',
      'dominant-baseline': itemStyle['dominant-baseline'] ?? 'middle',
    };
    if (it.scale) {
      this.drawScale(item, it, x, centerY, symbolPadding, textAttrs);
      return;
    }
    renderer.create('rect', {
      x, y: centerY - SWATCH / 2, width: SWATCH, height: SWATCH, rx: 2,
      fill: it.visible ? it.color : THEME.legend.hiddenColor,
    }, item);
    const label = renderer.text(it.label, x + SWATCH + symbolPadding, centerY, {
      ...FONTS.legend,
      ...itemStyle,
      fill: it.visible ? visibleFill : THEME.legend.hiddenColor,
      'text-decoration': it.visible ? visibleTextDecoration : 'line-through',
      'dominant-baseline': itemStyle['dominant-baseline'] ?? 'middle',
    }, item);
    label.style.userSelect = 'none';
    const note = Legend.note(it, this.cfg.options);
    if (note) {
      const { fontSize, fontFamily } = Legend.metrics(this.cfg.options);
      const nx = x + SWATCH + symbolPadding + measureLabelWidth(it.label, fontSize, fontFamily) + NOTE_GAP;
      const el = renderer.text(note.shown, nx, centerY, {
        ...FONTS.legend,
        ...itemStyle,
        'font-size': `${fontSize - 1}px`,
        'font-weight': 'normal',
        fill: it.visible ? visibleFill : THEME.legend.hiddenColor,
        'fill-opacity': '0.72',
        'dominant-baseline': itemStyle['dominant-baseline'] ?? 'middle',
      }, item);
      el.classList.add('facet-legend-note');
      el.style.userSelect = 'none';
      if (plainText(note.shown) !== note.full) renderer.create('title', {}, el).textContent = note.full;
    }
  }

  /** `label  min [gradient bar] max`. */
  private drawScale(
    item: SVGGElement,
    it: LegendItem,
    x: number,
    centerY: number,
    gap: number,
    textAttrs: Record<string, string>,
  ): void {
    const { renderer, options } = this.cfg;
    const { fontSize, fontFamily } = Legend.metrics(options);
    const scale = it.scale!;
    item.classList.add('facet-legend-scale');
    let cx = x;
    const text = (t: string) => {
      const el = renderer.text(t, cx, centerY, textAttrs, item);
      el.style.userSelect = 'none';
      cx += measureLabelWidth(t, fontSize, fontFamily);
    };
    if (it.label) {
      text(it.label);
      cx += gap * 2;
    }
    text(scale.min);
    cx += gap;
    const colors = scale.colors.length ? scale.colors : [it.color];
    let fill = THEME.legend.hiddenColor;
    if (it.visible) {
      const id = `facet-legend-scale-${++scaleGradientId}`;
      const defs = renderer.create('defs', {}, item);
      const gradient = renderer.create('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
      colors.forEach((color, i) =>
        renderer.create('stop', {
          offset: colors.length > 1 ? i / (colors.length - 1) : 0,
          'stop-color': color,
        }, gradient),
      );
      fill = `url(#${id})`;
    }
    renderer.create('rect', {
      x: cx, y: centerY - SCALE_BAR_HEIGHT / 2, width: SCALE_BAR_WIDTH, height: SCALE_BAR_HEIGHT, rx: 2,
      fill,
    }, item);
    // Zero's place along the bar, when the values run either side of it.
    if (scale.zero != null && scale.zero > 0 && scale.zero < 1) {
      const zx = cx + SCALE_BAR_WIDTH * scale.zero;
      const tick = renderer.create('line', {
        x1: zx, x2: zx, y1: centerY - SCALE_BAR_HEIGHT / 2 - 2, y2: centerY + SCALE_BAR_HEIGHT / 2 + 2,
        stroke: THEME.axis.lineColor, 'stroke-width': 1.5, class: 'facet-legend-zero',
      }, item);
      tick.appendChild(renderer.create('title', {})).textContent = '0';
    }
    cx += SCALE_BAR_WIDTH + gap;
    text(scale.max);
  }

  private renderHorizontal(g: SVGGElement): void {
    const { items, options, width, x: originX, y } = this.cfg;
    const padding = legendPadding(options);
    const contentWidth = Math.max(0, width - padding * 2);
    const widths = Legend.itemWidths(items, options);
    const rows = Legend.rows(items, contentWidth, options);
    const { rowHeight } = Legend.metrics(options);

    rows.forEach((row, r) => {
      const totalW = row.reduce((s, i) => s + widths[i], 0);
      let startX = originX + padding;
      if (options.align === 'right')
        startX = originX + padding + contentWidth - totalW;
      else if (options.align !== 'left')
        startX = originX + padding + (contentWidth - totalW) / 2;

      let cx = startX;
      const rowY = y + padding + r * rowHeight;
      for (const i of row) {
        this.drawItem(g, items[i], i, cx, rowY);
        cx += widths[i];
      }
    });
  }

  /** Top to bottom, then in further columns when they don't fit the
   * height; past the last column's room the rest are counted: "+N more". */
  private renderVertical(g: SVGGElement): void {
    const { items, options, x, y, width, height } = this.cfg;
    const padding = legendPadding(options);
    const { rowHeight } = Legend.metrics(options);
    const { columns, rows, columnWidth } = Legend.columns(items, options, height, width - padding * 2 + DEFAULT_ITEM_GAP / 2);
    const room = columns * rows;
    const shown = items.length > room ? room - 1 : items.length;
    const at = (i: number) => ({
      x: x + padding + Math.floor(i / rows) * (columnWidth + DEFAULT_ITEM_GAP),
      y: y + padding + (i % rows) * rowHeight,
    });
    for (let i = 0; i < shown; i++) this.drawItem(g, items[i], i, at(i).x, at(i).y);
    if (shown < items.length) {
      const { x: mx, y: my } = at(shown);
      const more = this.cfg.renderer.text(word('moreItems', { count: items.length - shown }), mx, my + Legend.metrics(options).lineHeight / 2, {
        ...FONTS.legend,
        ...sanitizeStyle(options.itemStyle),
        fill: THEME.legend.hiddenColor,
        'dominant-baseline': 'middle',
        class: 'facet-legend-more',
      }, g);
      more.style.userSelect = 'none';
      const title = this.cfg.renderer.create('title', {}, more);
      title.textContent = items.slice(shown).map((it) => it.label).join(', ');
    }
  }
}
