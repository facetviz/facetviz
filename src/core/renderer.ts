/**
 * Thin, dependency-free wrapper around the SVG DOM.
 *
 * Every other module draws through this class and never touches
 * `document.createElementNS` directly. That keeps the SVG-specific knowledge in
 * one file: if the rendering backend ever changed (canvas, server-side string
 * output, etc.) only this module would need to be rewritten.
 */

import { isRich, runAttrs, runsOf } from './rich-text.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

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
    const el = this.create('text', { x, y, ...attrs }, parent ?? this.root);
    // Text in pieces (rich-text.ts): a <tspan> each, in its own style.
    if (isRich(content)) {
      for (const run of runsOf(content)) {
        const span = this.create('tspan', runAttrs(run), el);
        span.textContent = run.text;
      }
    } else el.textContent = content;
    return el;
  }

  /**
   * Measure SVG text using the live renderer when the DOM supports it, with a
   * deterministic font-size fallback for headless and pre-mount environments.
   */
  measureText(content: string, attrs: Attrs = {}): { width: number; height: number } {
    // Each measurement forces a layout, so one text in one style is measured
    // once per render (an axis with thousands of categories asks again and
    // again). `clear` forgets them, as a new render may change the fonts.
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
    const size = this.measureNow(content, attrs);
    this.measured.set(key, size);
    return size;
  }

  private measured = new Map<string, { width: number; height: number }>();

  private measureNow(content: string, attrs: Attrs): { width: number; height: number } {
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
    this.measured.clear();
    while (this.root.firstChild) this.root.removeChild(this.root.firstChild);
  }

  mount(container: HTMLElement): void {
    container.appendChild(this.root);
  }
}
