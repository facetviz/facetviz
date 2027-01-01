/** Value axis scales from axis options: fixed ticks, log scales, and two axes on one grid. */

import type { AxisOptions } from "./options.js";
import { LinearScale, LogScale, Scale, SymLogScale, intervalTicks } from "./scale.js";

/** A log axis that skips values at or below zero (not a symmetric one). */
export function positiveLog(opts: AxisOptions): boolean {
  return opts.type === "log" && opts.log?.mode !== "symmetric";
}

/**
 * Whether a value axis reaches zero: always with `startOnZero: true`, never
 * with `false`, else when its marks grow from zero (`byDefault`).
 */
export function reachesZero(opts: AxisOptions, byDefault: boolean): boolean {
  return opts.startOnZero ?? byDefault;
}

/** The axis's fixed ticks over [lo, hi]: every `tickInterval` from `tickOrigin`, none for `'none'`, else undefined (automatic). */
export function fixedTicks(opts: AxisOptions, lo: number, hi: number): number[] | undefined {
  if (opts.tickInterval === "none") return [];
  if (typeof opts.tickInterval === "number") {
    // An interval so small it would give hundreds of ticks (they'd pile up
    // unreadably) falls back to automatic ticks.
    if (!(opts.tickInterval > 0) || (hi - lo) / opts.tickInterval > 200) return undefined;
    // Counted from an origin, a tick may fall just past zero; values all on
    // one side of it keep the axis there.
    return intervalTicks(lo, hi, opts.tickInterval, opts.tickOrigin ?? 0).filter(
      (t) => !(lo >= 0 && t < 0) && !(hi <= 0 && t > 0),
    );
  }
  return undefined;
}

/** A logarithmic scale for `opts`: symmetric (through zero) or positive, on its base. */
export function logScale(opts: AxisOptions, domain: [number, number], range: [number, number], reversed?: boolean): Scale {
  const ticks = opts.tickInterval === "none" ? [] : undefined;
  if (opts.log?.mode === "symmetric")
    return new SymLogScale({ domain, range, reversed, base: opts.log.base, ...(ticks ? { ticks } : {}) });
  return new LogScale({
    domain,
    range,
    reversed,
    base: opts.log?.base,
    tickCount: opts.tickCount,
    niceMin: opts.min === undefined,
    niceMax: opts.max === undefined,
    ...(ticks ? { ticks } : {}),
  });
}

/** The smallest of 1, 2, 2.5, 5 × 10^k at least `x`. */
export function niceCeil(x: number): number {
  if (!(x > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  return ([1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= x * (1 - 1e-9)) ?? 10 * p);
}

/**
 * A second value axis whose ticks fall on `primary`'s (as many, evenly
 * spaced) and whose zero is level with the primary's, covering [lo, hi];
 * undefined when the primary isn't evenly ticked or zero can't line up.
 */
export function alignedScale(primary: Scale, range: [number, number], lo: number, hi: number, reversed?: boolean, keepZero = true): Scale | undefined {
  if (!(primary instanceof LinearScale)) return undefined;
  const ticks = primary.ticks() as number[];
  const domain = primary.domain;
  const n = ticks.length - 1;
  if (n < 1 || !domain) return undefined;
  const step = ticks[1] - ticks[0];
  if (!(step > 0) || ticks.some((t, i) => Math.abs(t - (ticks[0] + i * step)) > step * 1e-6)) return undefined;
  if (Math.abs(domain[0] - ticks[0]) > step * 1e-6 || Math.abs(domain[1] - ticks[n]) > step * 1e-6) return undefined;
  const z = -ticks[0] / step; // index of the primary's zero
  let s: number;
  let start: number;
  if (keepZero && z >= -1e-9 && z <= n + 1e-9) {
    const need: number[] = [];
    if (hi > 0) { if (n - z < 1e-9) return undefined; need.push(hi / (n - z)); }
    if (lo < 0) { if (z < 1e-9) return undefined; need.push(-lo / z); }
    s = niceCeil(Math.max(...need, 0) || 1);
    start = -z * s;
  } else {
    s = niceCeil((hi - lo) / n || 1);
    start = Math.floor(lo / s) * s;
    for (let k = 0; start + n * s < hi && k < 20; k++) {
      s = niceCeil(s * 1.0001);
      start = Math.floor(lo / s) * s;
    }
  }
  const values = Array.from({ length: n + 1 }, (_, i) => Number((start + i * s).toPrecision(12)));
  return new LinearScale({ domain: [values[0], values[n]], range, reversed, ticks: values, nice: false });
}

/**
 * `alignedScale`, and when the first axis stops at zero on the side the
 * second axis's values cross to (e.g. 0 – 800K beside −4% – 30%), the
 * first axis grown one step past zero so both zeros line up. Which axis is
 * on the left then doesn't change either axis's range.
 */
export function alignedPair(primary: Scale, range: [number, number], lo: number, hi: number, reversed?: boolean): { primary: Scale; secondary: Scale } | undefined {
  const direct = alignedScale(primary, range, lo, hi, reversed);
  if (direct) return { primary, secondary: direct };
  if (!(primary instanceof LinearScale)) return undefined;
  const ticks = primary.ticks() as number[];
  const n = ticks.length - 1;
  if (n < 1) return undefined;
  const step = ticks[1] - ticks[0];
  if (!(step > 0)) return undefined;
  const z = -ticks[0] / step;
  if (!(z >= -1e-9 && z <= n + 1e-9)) return undefined;
  const below = lo < 0 && z < 1e-9 ? 1 : 0;
  const above = hi > 0 && n - z < 1e-9 ? 1 : 0;
  if (!below && !above) return undefined;
  const grown = Array.from({ length: n + 1 + below + above }, (_, i) => Number((ticks[0] + (i - below) * step).toPrecision(12)));
  const wider = primary.withTicks(grown);
  const secondary = alignedScale(wider, range, lo, hi, reversed);
  return secondary ? { primary: wider, secondary } : undefined;
}

/** A second value axis on `primary`'s grid lines over [lo, hi], its zero wherever its own values put it. */
export function gridScale(primary: Scale, range: [number, number], lo: number, hi: number, reversed?: boolean): { primary: Scale; secondary: Scale } | undefined {
  const secondary = alignedScale(primary, range, lo, hi, reversed, false);
  return secondary ? { primary, secondary } : undefined;
}

/** A second value axis's scale on `primary`'s range and ticks, over `range`. */
export function syncedScale(primary: Scale, range: [number, number]): Scale {
  const domain = (primary as LinearScale).domain;
  if (primary instanceof LogScale || primary instanceof SymLogScale || !domain) return primary;
  return new LinearScale({ domain, range, ticks: primary.ticks() as number[], nice: false });
}
