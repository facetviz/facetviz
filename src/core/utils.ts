/** Small, self-contained helpers shared across modules. */

import { FONT_SCALE_STATE } from './font-scale-state.js';
import { currentLocale, localNumber } from './locale.js';

export function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep-merge `source` into a copy of `target`. Arrays are replaced wholesale. */
export function merge<T>(target: T, ...sources: Array<Partial<T> | undefined>): T {
  const out: any = Array.isArray(target) ? [...(target as any)] : { ...(target as any) };
  for (const source of sources) {
    if (!source) continue;
    for (const key of Object.keys(source)) {
      const sv = (source as any)[key];
      const tv = out[key];
      if (isObject(sv) && isObject(tv)) {
        out[key] = merge(tv, sv);
      } else if (sv !== undefined) {
        out[key] = sv;
      }
    }
  }
  return out as T;
}

/** An options object, rather than a Date, an element or a class instance. */
function isPlain(v: unknown): v is Record<string, unknown> {
  if (!isObject(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === null || proto === Object.prototype || Object.getPrototypeOf(proto) === null;
}

/**
 * `T` with `null` allowed for any optional setting at any depth, to clear it.
 * Arrays, functions and DOM objects are given whole.
 */
export type Clearable<T> = T extends readonly unknown[] | ((...args: never[]) => unknown)
  ? T
  : T extends object
    ? { [K in keyof T]?: Clearable<T[K]> | null }
    : T;

/**
 * `target` with an update laid over it, as {@link merge} does, except that
 * `null` removes a setting, back to its default. Arrays are replaced whole,
 * and a `null` inside one (a gap in `data`) is kept.
 */
export function applyUpdate<T>(target: T, update: unknown): T {
  const out: Record<string, unknown> = { ...(target as Record<string, unknown>) };
  for (const [key, value] of Object.entries(update as Record<string, unknown>)) {
    if (value === null) delete out[key];
    else if (isPlain(value)) out[key] = applyUpdate(isObject(out[key]) ? out[key] : {}, value);
    else if (value !== undefined) out[key] = value;
  }
  return out as T;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Sum an array of numbers, ignoring null/undefined. */
export function sum(values: Array<number | null | undefined>): number {
  let total = 0;
  for (const v of values) if (typeof v === 'number' && !Number.isNaN(v)) total += v;
  return total;
}

/** Math.min / Math.max over an array without spreading it into arguments
 * (a spread of more than ~100k values overflows the call stack). Same
 * answers as Math.min(...values): Infinity / -Infinity when empty, NaN if
 * any value is NaN. */
export function minOf(values: readonly number[]): number {
  let m = Infinity;
  for (const v of values) {
    if (v !== v) return NaN;
    if (v < m) m = v;
  }
  return m;
}

export function maxOf(values: readonly number[]): number {
  let m = -Infinity;
  for (const v of values) {
    if (v !== v) return NaN;
    if (v > m) m = v;
  }
  return m;
}

export function extent(values: number[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === Infinity) return [0, 1];
  return [min, max];
}

/**
 * Min/max decimation for dense lines. Points are bucketed by their x-pixel
 * column; each column keeps its first, min-y, max-y and last point (in x order)
 * so peaks and troughs survive. Reduces an N-point line to ~4× the pixel width
 * with a near-identical silhouette. `pts` should be in pixel space, x-sorted.
 */
export function decimateLine<T extends { x: number; y: number }>(pts: T[], targetPerColumn = 1): T[] {
  if (pts.length < 400) return pts;
  const out: T[] = [];
  let colX = Math.round(pts[0].x / targetPerColumn);
  let first: T | null = null, last: T | null = null, min: T | null = null, max: T | null = null;
  const flush = () => {
    if (!first) return;
    const chosen = [first, min!, max!, last!].filter((p, i, a) => a.indexOf(p) === i).sort((a, b) => a.x - b.x);
    out.push(...chosen);
  };
  for (const p of pts) {
    const cx = Math.round(p.x / targetPerColumn);
    if (cx !== colX) { flush(); colX = cx; first = min = max = last = null; }
    if (!first) first = p;
    if (!min || p.y < min.y) min = p;
    if (!max || p.y > max.y) max = p;
    last = p;
  }
  flush();
  return out;
}

/** Deterministic pseudo-random in [0,1) from a seed — used for jitter. */
export function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Replace `{token}` placeholders in a format string.
 *
 * Supports:
 *  - dotted paths — `{point.name}`, `{point.meta.owner}`
 *  - number format specifiers after a colon — `{y:,.1f}`, `{y:.0%}`,
 *    `{y:$,.2f}`, `{value:.2s}` (see {@link formatValue})
 *  - date format specifiers — `{x:%Y-%m-%d}` when the value is a Date/timestamp
 */
export function formatString(template: string, ctx: Record<string, unknown>): string {
  return template.replace(/\{([^{}:]+)(?::([^{}]*))?\}/g, (_, path: string, spec?: string) => {
    const value = resolvePath(ctx, path.trim());
    if (value === undefined || value === null) return '';
    if (spec !== undefined && spec !== '') {
      if (/%[a-zA-Z]/.test(spec)) return formatDate(value as string | number | Date, spec);
      if (typeof value === 'number') return formatValue(value, spec);
    }
    return localNumber(value);
  });
}

/** Escape text before interpolating it into an HTML fragment. */
export function escapeHTML(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * HTML-safe counterpart to {@link formatString}. The template itself may
 * contain trusted markup, but every substituted value is escaped.
 */
export function formatHTMLString(template: string, ctx: Record<string, unknown>): string {
  return template.replace(/\{([^{}:]+)(?::([^{}]*))?\}/g, (_, path: string, spec?: string) => {
    const value = resolvePath(ctx, path.trim());
    if (value === undefined || value === null) return '';
    let formatted: unknown = localNumber(value);
    if (spec !== undefined && spec !== '') {
      if (/%[a-zA-Z]/.test(spec)) formatted = formatDate(value as string | number | Date, spec);
      else if (typeof value === 'number') formatted = formatValue(value, spec);
    }
    return escapeHTML(formatted);
  });
}

function resolvePath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

/** Group the integer part of a numeric string (`1234.5`) with a thousands separator. */
export function groupThousands(numStr: string, sep = currentLocale().thousands): string {
  const neg = numStr.startsWith('-');
  const body = neg ? numStr.slice(1) : numStr;
  const [int, frac] = body.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return (neg ? '-' : '') + grouped + (frac !== undefined ? currentLocale().decimal + frac : '');
}

/** Abbreviate large numbers with an SI-style suffix (k, M, B, T). */
export function abbreviateNumber(value: number, decimals = 1): string {
  const { units } = currentLocale();
  const abs = Math.abs(value);
  for (let i = 4; i > 0; i--) {
    const unit = 1000 ** i;
    if (abs >= unit) return toLocal((value / unit).toFixed(decimals).replace(/\.0+$/, '')) + units[i - 1];
  }
  return toLocal(unsignedZero(trimZeros(value.toFixed(decimals))));
}

function trimZeros(s: string): string {
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

/** A number already written with a point, with the locale's decimal separator. */
function toLocal(s: string): string {
  return s.replace('.', currentLocale().decimal);
}

/** A value that rounds to zero has no sign: `-0.0` is `0.0`. */
function unsignedZero(s: string): string {
  return /^-[0.]+$/.test(s) ? s.slice(1) : s;
}

/**
 * Where the format itself starts in a spec, after its prefix: at the decimals
 * or a grouped type (`,.0f`, `.2s`, `,d`) if there are any, else at the first
 * comma, `%` or type letter that stands alone, else at one with its unit
 * straight after it (`dpx`).
 */
function formatStart(spec: string): number {
  const precise = spec.search(/,?\.\d|,[sfed%]/);
  if (precise >= 0) return precise;
  const loose = /[,%]|(^|[^\p{L}])[sfed](?!\p{L})/u.exec(spec) ?? /(^|[^\p{L}])[sfed]/u.exec(spec);
  if (loose) return loose.index + (loose[1]?.length ?? 0);
  const digit = spec.search(/\d/);
  return digit >= 0 ? digit : spec.length;
}

/**
 * Format a number against a compact, printf-style spec:
 *
 *   [prefix][,][.decimals][type][suffix]
 *
 *   type: `f` fixed · `%` percent (×100) · `s` SI-abbreviated · `e` exponential
 *         · `d` integer · (omitted) plain
 *
 * Examples: `,.0f` → `1,234` · `.1%` → `12.3%` · `$,.2f` → `$1,234.50`
 *           · `.2s` → `1.23M` · `.3e` → `1.235e+3` · `Rs ,.0f` → `Rs 1,234`
 *
 * A prefix may contain any letters: a type letter inside a word isn't one.
 */
export function formatValue(value: number, spec: string): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '';
  const at = formatStart(spec);
  const prefix = spec.slice(0, at);
  const [, comma, decStr, type, suffix = ''] = /^(,)?(?:\.(\d+))?([sfed%])?([^]*)$/.exec(spec.slice(at))!;
  const decimals = decStr !== undefined ? parseInt(decStr, 10) : undefined;

  let out: string;
  let unit = '';
  switch (type) {
    case '%': out = (value * 100).toFixed(decimals ?? 0); unit = '%'; break;
    case 's': return `${prefix}${abbreviateNumber(value, decimals ?? 1)}${suffix}`;
    case 'e': return `${prefix}${toLocal(value.toExponential(decimals ?? 2))}${suffix}`;
    case 'd': out = Math.round(value).toString(); break;
    default: out = decimals !== undefined ? value.toFixed(decimals) : String(value);
  }
  out = unsignedZero(out);
  out = comma ? groupThousands(out) : toLocal(out);
  return `${prefix}${out}${unit}${suffix}`;
}

/** Format a number with optional decimals, prefix and suffix (legacy helper). */
export function formatNumber(
  value: number | undefined,
  opts: { decimals?: number; prefix?: string; suffix?: string; thousands?: boolean } = {},
): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '';
  let n = unsignedZero(opts.decimals !== undefined ? value.toFixed(opts.decimals) : String(value));
  n = opts.thousands ? groupThousands(n) : toLocal(n);
  return `${opts.prefix ?? ''}${n}${opts.suffix ?? ''}`;
}

/**
 * Read a date the way charts show it, in local time. JavaScript takes a string
 * with no time (`2024-01-01`, `2024-01`, `2024`) as midnight UTC, which is still
 * the day before west of UTC, so those become local midnight of the day they
 * name. Everything else is a moment in time and is read as usual.
 */
export function parseDate(value: string | number | Date): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) return date;
  if (!/^\d{4}(-\d{2}){0,2}$/.test(value)) return date;
  const local = new Date(2000, 0, 1);
  local.setFullYear(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return local;
}

/** Format a Date / timestamp with strftime-style tokens (`%Y-%m-%d %H:%M`).
 *  A string with no time (`2024-01-01`) keeps its own day in every time zone. */
export function formatDate(value: string | number | Date, pattern: string): string {
  const d = parseDate(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const p2 = (n: number) => String(n).padStart(2, '0');
  const { months, shortMonths, days, shortDays } = currentLocale();
  const map: Record<string, string> = {
    Y: String(d.getFullYear()), y: p2(d.getFullYear() % 100),
    m: p2(d.getMonth() + 1), b: shortMonths[d.getMonth()], B: months[d.getMonth()],
    d: p2(d.getDate()), e: String(d.getDate()),
    H: p2(d.getHours()), M: p2(d.getMinutes()), S: p2(d.getSeconds()),
    a: shortDays[d.getDay()], A: days[d.getDay()],
  };
  return pattern.replace(/%([A-Za-z])/g, (_, t: string) => map[t] ?? `%${t}`);
}

/**
 * Produce nice datetime ticks (timestamps) and a matching strftime format for
 * the span, so a `type: 'datetime'` axis reads with sensible date labels.
 */
export function niceDateTicks(min: number, max: number, count = 6, weekStart = 1): { ticks: number[]; format: string } {
  const span = max - min || 1;
  const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR, YEAR = 365 * DAY;
  let step: number, format: string, floor: (t: number) => number, next: (t: number) => number;

  if (span > 2 * YEAR) {
    format = '%Y';
    floor = (t) => new Date(new Date(t).getFullYear(), 0, 1).getTime();
    const yStep = Math.max(1, Math.ceil(span / YEAR / count));
    next = (t) => { const d = new Date(t); return new Date(d.getFullYear() + yStep, 0, 1).getTime(); };
    step = 0;
  } else if (span > 60 * DAY) {
    format = "%b %Y";
    floor = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
    const mStep = Math.max(1, Math.ceil(span / (30 * DAY) / count));
    next = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + mStep, 1).getTime(); };
    step = 0;
  } else if (span > 2 * DAY) {
    // Local days (dates are local midnights), stepping by calendar day so a
    // daylight-saving change doesn't shift them; weeks start on `weekStart`.
    format = '%b %d';
    const days = niceUnit(span / count, [DAY, 2 * DAY, 7 * DAY, 14 * DAY]) / DAY;
    floor = (t) => {
      const d = new Date(t);
      const back = days >= 7 ? (d.getDay() - weekStart + 7) % 7 : 0;
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime();
    };
    next = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime(); };
    step = 0;
  } else if (span > 2 * HOUR) {
    format = '%H:%M';
    step = niceUnit(span / count, [HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR]);
    const hours = step / HOUR;
    // Local hours (a half-hour time zone would put UTC hours on :30).
    floor = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(d.getHours() / hours) * hours).getTime(); };
    next = (t) => t + step;
  } else {
    format = '%H:%M';
    step = niceUnit(span / count, [MIN, 5 * MIN, 10 * MIN, 15 * MIN, 30 * MIN]);
    floor = (t) => Math.floor(t / MIN) * MIN;
    next = (t) => t + step;
  }

  const ticks: number[] = [];
  for (let t = floor(min); t <= max && ticks.length < 100; t = next(t)) {
    if (t >= min) ticks.push(t);
  }
  if (!ticks.length) ticks.push(min, max);
  return { ticks, format };
}

function niceUnit(target: number, choices: number[]): number {
  return choices.find((c) => c >= target) ?? choices[choices.length - 1];
}

/** Produce ~`count` "nice" tick values covering [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) {
    // Degenerate range: fabricate a small window around the value.
    const pad = Math.abs(min) || 1;
    min -= pad;
    max += pad;
  }
  // Pick the interval from the actual data span. Rounding the span first and
  // then rounding the interval again can compound the headroom considerably
  // (for example, 0..110 with six ticks used to expand all the way to 150).
  const step = niceNum((max - min) / Math.max(1, count - 1), true);
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step * 0.5; v += step) {
    // Guard against floating point dust like 0.30000000000000004.
    ticks.push(Number(v.toFixed(10)));
  }
  return ticks;
}

function niceNum(range: number, round: boolean): number {
  const exponent = Math.floor(Math.log10(range || 1));
  const fraction = range / Math.pow(10, exponent);
  let niceFraction: number;
  if (round) {
    niceFraction = fraction < 1.5 ? 1 : fraction < 3 ? 2 : fraction < 7 ? 5 : 10;
  } else {
    niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  }
  return niceFraction * Math.pow(10, exponent);
}

/**
 * Clamp a font-size value to a sane range — a typo'd numeric font-size (e.g.
 * `110000`) would otherwise render as a giant illegible glyph filling the
 * chart instead of failing safely. Non-numeric/unparseable values pass
 * through untouched (the browser's own fallback handles those).
 */
export function clampFontSize(value: string): string {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return value;
  const unit = /[a-z%]+$/i.exec(value)?.[0] ?? 'px';
  const clamped = Math.min(Math.max(n, 6), 72);
  return clamped === n ? value : `${clamped}${unit}`;
}

// Scales a font-size value by the current render's `chartFontScale`, unless
// the caller opted out via `chart.scaleFonts: false` (FONT_SCALE_STATE.
// scaleExplicit) -- in which case an explicit style stays the exact pixel
// value the caller asked for, regardless of chart size. On (the default), a
// caller's font-size is instead treated the same as the theme's own
// defaults: the size *at the chart's reference dimensions*, scaling with
// everything else.
function scaleFontSizeValue(value: string): string {
  if (!FONT_SCALE_STATE.scaleExplicit || FONT_SCALE_STATE.scale === 1) return value;
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return value;
  const unit = /[a-z%]+$/i.exec(value)?.[0] ?? 'px';
  return `${n * FONT_SCALE_STATE.scale}${unit}`;
}

/**
 * Normalize a user-supplied SVG/CSS style object -- aliasing CSS property
 * names to their SVG equivalents, scaling `font-size` when `chart.
 * scaleFonts` is on (see {@link scaleFontSizeValue}), then clamping it (see
 * {@link clampFontSize}) as the final safety net regardless of that scale.
 * Every other property passes through untouched.
 */
export function sanitizeStyle(
  style?: Record<string, string>,
): Record<string, string> {
  if (!style) return {};
  const normalized = { ...style };
  const aliases: Record<string, string> = {
    fontSize: 'font-size',
    fontWeight: 'font-weight',
    fontFamily: 'font-family',
    fontStyle: 'font-style',
    letterSpacing: 'letter-spacing',
    textDecoration: 'text-decoration',
    color: 'fill',
  };
  for (const [cssName, svgName] of Object.entries(aliases)) {
    if (normalized[cssName] !== undefined && normalized[svgName] === undefined)
      normalized[svgName] = normalized[cssName];
    delete normalized[cssName];
  }
  const rawFontSize = normalized['font-size'];
  if (rawFontSize === undefined) return normalized;
  const clamped = clampFontSize(scaleFontSizeValue(rawFontSize));
  return clamped === rawFontSize
    ? normalized
    : { ...normalized, 'font-size': clamped };
}

/** Whether the reader's system asks for less motion. */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
