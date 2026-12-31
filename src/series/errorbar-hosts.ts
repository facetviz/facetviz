import type { BaseSeries } from './base.js';

/**
 * The column each error bar belongs to. With as many of one as of the other
 * they pair up in order (A, B, errors of A, errors of B); otherwise an error
 * bar belongs to the last column before it, or the first when none is.
 */
export function errorBarHosts(series: BaseSeries[]): Map<BaseSeries, BaseSeries> {
  const hosts = new Map<BaseSeries, BaseSeries>();
  const errors = series.filter((s) => s.type === 'errorbar');
  if (!errors.length) return hosts;
  const columns = series.filter((s) => s.type !== 'errorbar' && s.capabilities().grouped);
  if (!columns.length) return hosts;
  if (columns.length === errors.length) {
    errors.forEach((e, i) => hosts.set(e, columns[i]));
    return hosts;
  }
  let last = columns[0];
  for (const s of series) {
    if (s.type === 'errorbar') hosts.set(s, last);
    else if (s.capabilities().grouped) last = s;
  }
  return hosts;
}
