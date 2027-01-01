/**
 * Thin, dependency-free wrapper around the SVG DOM.
 *
 * Every other module draws through this class and never touches
 * `document.createElementNS` directly. That keeps the SVG-specific knowledge in
 * one file: if the rendering backend ever changed (canvas, server-side string
 * output, etc.) only this module would need to be rewritten.
 */

import { isRich, richLines, runAttrs, runsOf } from './rich-text.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The gap between a text's lines, in ems. */
const LINE_HEIGHT = 1.2;

interface TextSize {
  width: number;
  height: number;
}

/** Counts the times a font has finished loading: text may be wider since. */
let fontsLoaded = 0;
if (typeof document !== 'undefined')
  document.fonts?.addEventListener?.('loadingdone', () => { fontsLoaded += 1; });

/** Styles text inherits that change its size. */
const INHERITED = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch', 'fontVariant', 'fontFeatureSettings', 'fontVariationSettings', 'fontKerning', 'fontSizeAdjust', 'letterSpacing', 'wordSpacing', 'textTransform', 'textRendering'] as const;

/**
 * What measurements taken in `root` depend on. Undefined where they can't be
 * relied on later: out of the page, or hidden, where a browser measures 0.
 */
function measuringContext(root: SVGSVGElement): string | undefined {
  if (!root.isConnected || typeof getComputedStyle !== 'function' || !root.getClientRects?.().length) return undefined;
  const style = getComputedStyle(root);
  return `${fontsLoaded}|${INHERITED.map((name) => (style as unknown as Record<string, string>)[name]).join('|')}`;
}

export type Attrs = Record<string, string | number | undefined | null>;

export class Renderer {
  readonly root: SVGSVGElement;

  constructor(width: number, height: number) {
    this.root = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
    this.root.setAttribute('xmlns', SVG_NS);
    this.setSize(width, height);
    this.root.setAttribute('class', 'facet-root');
    // Never overflow the parent: scale down responsively if the container is
    // narrower than the intrinsic width.
    this.root.style.maxWidth = '100%';
    this.root.style.height = 'auto';
    this.root.style.display = 'block';
  }

  setSize(width: number, height: number): void {
    this.root.setAttribute('width', String(width));
    this.root.setAttribute('height', String(height));
    this.root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  /** Create an SVG element with attributes, optionally appending to a parent. */
  create<K extends keyof SVGElementTagNameMap>(
    tag: K,
    attrs: Attrs = {},
    parent?: SVGElement,
  ): SVGElementTagNameMap[K] {
    const el = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
    this.attr(el, attrs);
    if (parent) parent.appendChild(el);
    return el;
  }

  /** A grouping <g>, the usual container for a logical chart part. */
  group(attrs: Attrs = {}, parent?: SVGElement): SVGGElement {
    return this.create('g', attrs, parent ?? this.root);
  }

  attr(el: SVGElement, attrs: Attrs): void {
    for (const key in attrs) {
      const value = attrs[key];
      if (value === undefined || value === null) continue;
      el.setAttribute(key, String(value));
    }
  }

  /** Positioned, styleable text. Returns the element so callers can measure it. */
  text(
    content: string,
    x: number,
    y: number,
    attrs: Attrs = {},
    parent?: SVGElement,
  ): SVGTextElement {
    // `data-grow="down"`: more lines go below the first (a label hanging
    // under its point); otherwise above it, or round it when centred.
    const { 'data-grow': grow, ...own } = attrs;
    const el = this.create('text', { x, y, ...own }, parent ?? this.root);
    const lines = content.includes('\n') ? richLines(content) : null;
    if (lines && lines.length > 1) {
      // A line break starts a line of its own, each lined up under the
      // text's x; the block sits where one line would (LINE_HEIGHT em apart).
      const n = lines.length;
      const baseline = String(own['dominant-baseline'] ?? '');
      const first = grow === 'down' || baseline === 'hanging' ? 0 : baseline === 'middle' || baseline === 'central' ? -((n - 1) * LINE_HEIGHT) / 2 : -(n - 1) * LINE_HEIGHT;
      lines.forEach((line, i) => {
        const row = this.create('tspan', { x, dy: `${i === 0 ? first : LINE_HEIGHT}em` }, el);
        this.fill(row, line || '\u200b');
      });
      return el;
    }
    this.fill(el, content);
    return el;
  }

  /** Text in pieces (rich-text.ts): a <tspan> each, in its own style. */
  private fill(el: SVGElement, content: string): void {
    if (isRich(content)) {
      for (const run of runsOf(content)) {
        const span = this.create('tspan', runAttrs(run), el);
        span.textContent = run.text;
      }
    } else el.textContent = content;
  }

  /**
   * Measure SVG text using the live renderer when the DOM supports it, with a
   * deterministic font-size fallback for headless and pre-mount environments.
   */
  measureText(content: string, attrs: Attrs = {}): { width: number; height: number } {
    // Each measurement forces a layout, so one text in one style is measured
    // once, for as long as renders keep asking for it (see `clear`).
    // Lines: as wide as the widest, one line height each.
    if (content.includes('\n')) {
      const lines = richLines(content);
      if (lines.length > 1) {
        const sizes = lines.map((l) => this.measureText(l, attrs));
        const one = Math.max(...sizes.map((m) => m.height), parseFloat(String(attrs['font-size'] ?? '11')) || 11);
        return { width: Math.max(...sizes.map((m) => m.width)), height: one * (1 + (lines.length - 1) * LINE_HEIGHT) };
      }
    }
    // Text in pieces: each run measured in its own style, added up.
    if (isRich(content)) {
      return runsOf(content).reduce(
        (acc, run) => {
          const m = this.measureText(run.text, { ...attrs, ...runAttrs(run) });
          return { width: acc.width + m.width, height: Math.max(acc.height, m.height) };
        },
        { width: 0, height: 0 },
      );
    }
    const key = `${content}\u0000${JSON.stringify(attrs)}`;
    const known = this.measured.get(key);
    if (known) return known;
    const before = this.measuredBefore.get(key);
    if (before) {
      this.measured.set(key, before);
      return before;
    }
    const size = this.measureNow(content, attrs);
    this.measured.set(key, size);
    return size;
  }

  /** Texts measured this render, and in the one before. */
  private measured = new Map<string, TextSize>();
  private measuredBefore = new Map<string, TextSize>();
  /** What the measurements of this render depend on besides the text's own style. */
  private measuredIn = '';

  /**
   * Keep the last render's measurements for the next one, unless the page's
   * fonts, or the style the chart's text inherits, have changed. A text no
   * longer asked for is forgotten after one more render.
   */
  private keepMeasurements(): void {
    const where = measuringContext(this.root);
    const keep = where !== undefined && where === this.measuredIn;
    this.measuredBefore = keep ? this.measured : new Map();
    this.measured = new Map();
    this.measuredIn = where ?? '';
  }

  private measureNow(content: string, attrs: Attrs): TextSize {
    const fontSize = parseFloat(String(attrs['font-size'] ?? '11')) || 11;
    const probe = this.text(content, -10000, -10000, {
      visibility: 'hidden',
      ...attrs,
    });
    // A run of a rich label (" in ") is measured on its own: its spaces at
    // the ends count, as they do drawn between the other runs.
    if (/^\s|\s$/.test(content)) (probe as SVGElement).style?.setProperty?.('white-space', 'pre');
    let width = 0;
    let height = fontSize;
    try {
      width = probe.getComputedTextLength?.() ?? 0;
      const box = probe.getBBox?.();
      if (box) {
        width = width || box.width;
        height = box.height || height;
      }
    } catch {
      // Headless SVG implementations often omit text measurement APIs.
    }
    probe.remove();
    return {
      width: width || content.length * fontSize * 0.6,
      height,
    };
  }

  /** Build an SVG path `d` string from segment tokens. */
  static path(segments: Array<(string | number)[]>): string {
    return segments.map((s) => s.join(' ')).join(' ');
  }

  clear(): void {
    this.keepMeasurements();
    while (this.root.firstChild) this.root.removeChild(this.root.firstChild);
  }

  mount(container: HTMLElement): void {
    container.appendChild(this.root);
    this.measuredIn = measuringContext(this.root) ?? '';
  }
}
