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

// SVG fragment IDs share the surrounding document's namespace. Keep resource
// IDs unique across chart instances so browsers do not resolve a series or
// text path against an element belonging to a different chart.
let svgIds = 0;
export const svgId = (name: string): string => `${name}-${++svgIds}`;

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
    const old = this.part && parent && this.reusable(tag, parent);
    if (old) {
      this.reused.set(old, this.attrsOf.get(old)!);
      this.attrsOf.set(old, {});
      this.nextChild.set(old, old.firstChild);
      this.attr(old, attrs);
      return old as SVGElementTagNameMap[K];
    }
    const el = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
    if (this.part) this.attrsOf.set(el, {});
    this.attr(el, attrs);
    if (parent === this.root) this.add(el);
    else parent?.insertBefore(el, this.nextChild.get(parent) ?? null);
    return el;
  }

  // -- Keeping elements between draws --------------------------------------
  //
  // Most of a chart's elements are its series' marks, and most redraws leave
  // them as they were. So a series' elements stay in the page when the chart
  // is cleared, and drawing the series again takes them in the order they
  // were made, writing only the attributes that differ. `keep` marks what is
  // drawn this way; `finish` ends the draw.

  /** The top-level elements of each part drawn by `keep`: last draw's, this one's. */
  private keptParts = new Map<string, SVGElement[]>();
  private drawnParts = new Map<string, SVGElement[]>();
  /** The part being drawn. */
  private part?: { old: SVGElement[]; drawn: SVGElement[] };
  /** The first of last draw's elements still to be taken: what is drawn now goes before it. */
  private waiting: ChildNode | null = null;
  /** The attributes of every element in a part. */
  private attrsOf = new WeakMap<Element, Record<string, string>>();
  /** The elements taken again in this draw, with the attributes they had. */
  private reused = new Map<SVGElement, Record<string, string>>();
  /** For each of those, its next child to take. */
  private nextChild = new Map<Element, ChildNode | null>();

  /**
   * Draw a part of the chart, with last draw's elements of the part of that
   * name where they still serve. Only for code that sets attributes through
   * the renderer and adds no listeners: both would outlive the draw.
   * @internal
   */
  keep(name: string, draw: () => void): void {
    while (this.drawnParts.has(name)) name += '+';
    const drawn: SVGElement[] = [];
    this.drawnParts.set(name, drawn);
    this.part = { old: [...(this.keptParts.get(name) ?? [])], drawn };
    try {
      draw();
    } finally {
      this.part = undefined;
    }
  }

  /** The element last drawn where a `tag` is wanted now, if it is one. */
  private reusable(tag: string, parent: SVGElement): SVGElement | undefined {
    const { old, drawn } = this.part!;
    const el = (parent === this.root ? old[0] : this.nextChild.get(parent)) as SVGElement | null | undefined;
    if (el?.localName !== tag || !this.attrsOf.has(el)) return undefined;
    if (parent !== this.root) {
      this.nextChild.set(parent, el.nextSibling);
      return el;
    }
    old.shift();
    drawn.push(el);
    // What stood before it isn't drawn any more, or is drawn later now.
    if (el.parentNode === this.root)
      while (this.waiting && this.waiting !== el) this.dropWaiting();
    if (this.waiting === el) this.waiting = el.nextSibling;
    else this.root.insertBefore(el, this.waiting);
    return el;
  }

  private dropWaiting(): void {
    const el = this.waiting!;
    this.waiting = el.nextSibling;
    el.remove();
  }

  /** Put an element on top of what has been drawn so far. @internal */
  add(el: SVGElement): void {
    this.part?.drawn.push(el);
    this.root.insertBefore(el, this.waiting);
  }

  /** The chart's top-level elements drawn so far. @internal */
  drawn(): Element[] {
    const all = Array.from(this.root.children);
    const end = this.waiting ? all.indexOf(this.waiting as Element) : -1;
    return end < 0 ? all : all.slice(0, end);
  }

  /** End a draw: update the elements taken again, and remove those that weren't. @internal */
  finish(): void {
    for (const [el, had] of this.reused) {
      const has = this.attrsOf.get(el)!;
      for (const key in has) if (has[key] !== had[key]) el.setAttribute(key, has[key]);
      for (const key in had) if (!(key in has)) el.removeAttribute(key);
    }
    this.reused.clear();
    for (let child of this.nextChild.values())
      while (child) {
        const next: ChildNode | null = child.nextSibling;
        child.remove();
        child = next;
      }
    this.nextChild.clear();
    while (this.waiting) this.dropWaiting();
    this.keptParts = this.drawnParts;
    this.drawnParts = new Map();
  }

  /** A grouping <g>, the usual container for a logical chart part. */
  group(attrs: Attrs = {}, parent?: SVGElement): SVGGElement {
    return this.create('g', attrs, parent ?? this.root);
  }

  attr(el: SVGElement, attrs: Attrs): void {
    for (const key in attrs) {
      const value = attrs[key];
      if (value === undefined || value === null) continue;
      const text = String(value);
      const known = this.attrsOf.get(el);
      if (known) known[key] = text;
      // One taken again is updated when the draw ends.
      if (!this.reused.has(el)) el.setAttribute(key, text);
    }
  }

  /** @internal */
  addClass(el: SVGElement, name: string): void {
    const known = this.attrsOf.get(el);
    const own = known ? known.class : el.getAttribute('class');
    this.attr(el, { class: own ? `${own} ${name}` : name });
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
      return;
    }
    const first = this.nextChild.get(el);
    if (first?.nodeType === 3 && (first as Text).data === content) {
      this.nextChild.set(el, first.nextSibling);
      return;
    }
    el.textContent = content;
    if (first) this.nextChild.set(el, null);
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
    const { part } = this;
    this.part = undefined;
    const probe = this.text(content, -10000, -10000, {
      visibility: 'hidden',
      ...attrs,
    });
    // A run of a rich label (" in ") is measured on its own: its spaces at
    // the ends count, as they do drawn between the other runs.
    if (/^\s|\s$/.test(content)) (probe as SVGElement).style?.setProperty?.('white-space', 'pre');
    this.part = part;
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
    // A draw that failed half way leaves nothing to go on from.
    if (this.drawnParts.size) {
      this.reused.clear();
      this.nextChild.clear();
      this.drawnParts.clear();
      this.keptParts.clear();
    }
    const kept = new Set<Element>();
    for (const part of this.keptParts.values()) for (const el of part) kept.add(el);
    for (const el of Array.from(this.root.childNodes)) if (!kept.has(el as Element)) el.remove();
    this.waiting = this.root.firstChild;
  }

  mount(container: HTMLElement): void {
    container.appendChild(this.root);
    this.measuredIn = measuringContext(this.root) ?? '';
  }
}
