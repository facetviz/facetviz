/**
 * Normalises the many accepted point shapes into one internal {@link Point}.
 *
 * Authors can pass `5`, `[cat, 5]`, `[cat, low, high]`, or a full object; every
 * series consumes the same normalised structure so the rendering code stays
 * simple.
 */

import type { PointInput, PointOptions } from './options.js';

export interface Point {
  /** Category label or numeric x value. */
  x: number | string;
  /** Zero-based position along a categorical x axis. */
  index: number;
  y?: number;
  low?: number;
  high?: number;
  /** Boxplot five-number summary. */
  box?: { min: number; q1: number; median: number; q3: number; max: number; outliers?: number[] };
  name?: string;
  color?: string;
  /** Original user options, surfaced back through tooltips and events. */
  options: PointOptions;

  // --- Filled in during layout ---
  /** Bump chart: its place among the series at its x, from 1. */
  rank?: number;
  /** Stack accumulation bottom / top (value-space). */
  stackLow?: number;
  stackHigh?: number;
  /** Stacked: whether it's the segment at its stack's far end (the top of
   * a stack up, the bottom of one down), and at its base. */
  stackEnd?: boolean;
  stackStart?: boolean;
  /** Percentage within a percent stack. */
  percent?: number;
}

export function normalizePoints(
  data: PointInput[],
  categories?: string[],
): Point[] {
  return data.map((raw, index) => normalizePoint(raw, index, categories));
}

/**
 * A point's field named by a chart option (an axis's `dimension`, a pie's
 * `dimensions`, a series filter): your own data in `custom` first, then a
 * field written on the point itself (as JavaScript callers may).
 */
export function pointField(opts: PointOptions, name: string): unknown {
  const own = opts.custom?.[name];
  return own !== undefined ? own : (opts as Record<string, unknown>)[name];
}

/** NaN and ±Infinity are gaps, as null is: a value that isn't a finite
 * number can't be placed, stacked or added into a total. Non-numbers (a
 * heatmap's row name, a category) pass through. */
function finite<T>(v: T): T | undefined {
  return typeof v === 'number' && !Number.isFinite(v) ? undefined : v;
}

function normalizePoint(
  raw: PointInput,
  index: number,
  categories?: string[],
): Point {
  const catX = categories?.[index] ?? index;

  if (raw === null) {
    return { x: catX, index, options: {} };
  }

  if (typeof raw === 'number') {
    const y = finite(raw);
    return { x: catX, index, y, options: y === undefined ? {} : { y } };
  }

  if (Array.isArray(raw)) {
    const [x, rawA, rawB] = raw;
    const a = finite(rawA);
    const b = finite(rawB);
    if (rawB !== undefined) {
      // [x, low, high]
      return {
        x,
        index,
        low: a,
        high: b,
        options: { x, low: a, high: b },
      };
    }
    return { x, index, y: a, options: { x, y: a } };
  }

  // PointOptions object
  const opts = raw as PointOptions;
  // A non-empty `name` acts as the x value (pie slices etc.); an empty name
  // falls back to the category / index so points don't collapse onto one x.
  const nameOrCat = opts.name !== undefined && opts.name !== '' ? opts.name : catX;
  const point: Point = {
    x: opts.x ?? nameOrCat,
    index,
    // A null value is a gap, as a bare null is (stacking and lines test for
    // undefined).
    y: finite(opts.y ?? undefined),
    low: finite(opts.low),
    high: finite(opts.high),
    name: opts.name,
    color: opts.color,
    options: opts,
  };
  if (
    opts.min !== undefined &&
    opts.q1 !== undefined &&
    opts.median !== undefined &&
    opts.q3 !== undefined &&
    opts.max !== undefined
  ) {
    point.box = {
      min: opts.min,
      q1: opts.q1,
      median: opts.median,
      q3: opts.q3,
      max: opts.max,
      outliers: opts.outliers?.length ? opts.outliers : undefined,
    };
  }
  return point;
}
