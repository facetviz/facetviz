/** Runtime interaction state that is not part of declarative series options. */
import type { BaseSeries } from '../series/base.js';
import type { Point } from '../core/point.js';

export interface SeriesRuntimeState {
  key: string;
  visible: boolean;
  /** Hidden points, by {@link keysOf}. */
  hiddenPoints: Set<string>;
}

/** Names told apart when they repeat: "Sales", then "Sales" the second time. */
function keysOf<T>(list: T[], nameOf: (item: T) => unknown): string[] {
  const seen = new Map<string, number>();
  return list.map((item) => {
    const name = String(nameOf(item));
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    return JSON.stringify([name, n]);
  });
}

const pointName = (p: Point) => p.name ?? p.x;

export function captureSeriesState(series: BaseSeries[]): SeriesRuntimeState[] {
  const keys = keysOf(series, (s) => s.name);
  return series.map((s, i) => {
    const hidden = new Set<string>();
    if (s.hiddenPoints.size)
      keysOf(s.points, pointName).forEach((key, j) => { if (s.hiddenPoints.has(s.points[j].index)) hidden.add(key); });
    return { key: keys[i], visible: s.visible, hiddenPoints: hidden };
  });
}

/** Give each series, and each of its points, the state its namesake had. */
export function restoreSeriesState(
  series: BaseSeries[],
  state: SeriesRuntimeState[],
): void {
  const byKey = new Map(state.map((s) => [s.key, s]));
  keysOf(series, (s) => s.name).forEach((key, i) => {
    const previous = byKey.get(key);
    if (!previous) return;
    const s = series[i];
    s.visible = previous.visible;
    s.hiddenPoints = new Set();
    if (previous.hiddenPoints.size)
      keysOf(s.points, pointName).forEach((k, j) => { if (previous.hiddenPoints.has(k)) s.hiddenPoints.add(s.points[j].index); });
  });
}
