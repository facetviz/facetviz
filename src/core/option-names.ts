/**
 * Options renamed in 0.4. The old names keep working until 1.0: they are read
 * into the new ones here, before anything else sees the options, and each
 * warns once on the console. The caller's own object is never changed.
 */

import type { AxisOptions, ChartOptions } from "./options.js";

type Loose = Record<string, unknown>;

const isObject = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);

const warned = new Set<string>();

function warn(old: string, now: string): void {
  if (warned.has(old)) return;
  warned.add(old);
  console.warn(`FacetViz: \`${old}\` is now \`${now}\`. The old name works until 1.0.`);
}

/** `obj` with `from` under the name `to`, which wins when both are given. */
function rename<T>(obj: T, from: string, to: string, path = ""): T {
  if (!isObject(obj) || obj[from] === undefined) return obj;
  warn(path + from, path + to);
  const { [from]: value, ...rest } = obj as Loose;
  if (rest[to] === undefined) rest[to] = value;
  return rest as T;
}

/** `obj` with `fn` applied to what it has under `key`; the same object when nothing changes. */
function within<T>(obj: T, key: string, fn: (value: unknown) => unknown): T {
  if (!isObject(obj) || obj[key] === undefined) return obj;
  const value = fn(obj[key]);
  return value === obj[key] ? obj : { ...obj, [key]: value };
}

/** `fn` applied to every entry of an array or record; the same one when nothing changes. */
function each(fn: (value: unknown) => unknown): (all: unknown) => unknown {
  return (all) => {
    if (Array.isArray(all)) {
      const next = all.map(fn);
      return next.some((v, i) => v !== all[i]) ? next : all;
    }
    if (!isObject(all)) return all;
    return Object.keys(all).reduce((out, key) => within(out, key, fn), all);
  };
}

function axisNames(path: string): (axis: unknown) => unknown {
  const one = (axis: unknown): unknown => {
    const range = (axis as AxisOptions | null)?.range;
    // Read where the axes are resolved, so a later update can still change
    // one part of a range.
    if (range?.mode === "fixed" || range?.start !== undefined || range?.end !== undefined)
      warn(`${path}.range.start / end`, `${path}.min / max`);
    if (range?.includeZero !== undefined) warn(`${path}.range.includeZero`, `${path}.startOnZero`);
    return rename(axis, "visible", "enabled", `${path}.`);
  };
  return (axis) => (Array.isArray(axis) ? each(one)(axis) : one(axis));
}

const EVENTS = [
  ["canvasClick", "partClick"],
  ["canvasDoubleClick", "partDoubleClick"],
  ["canvasContextMenu", "partContextMenu"],
  ["canvasResize", "partResize"],
  ["canvasNaturalSize", "layoutNaturalSize"],
] as const;

/** The same options under their current names. */
export function currentNames<T extends Partial<ChartOptions>>(options: T): T {
  let out = options;
  for (const axis of ["xAxis", "yAxis"]) out = within(out, axis, axisNames(axis));
  out = within(out, "panes", each((pane) => within(pane, "yAxis", axisNames("panes[].yAxis"))));
  out = rename(out, "canvas", "layout");
  out = within(out, "layout", (layout) => {
    let l = within(layout, "axes", each(axisNames("layout.axes[]")));
    l = within(l, "headers", each((h) => rename(h, "visible", "enabled", "layout.headers[].")));
    return within(l, "fieldLabels", each((f) => rename(f, "visible", "enabled", "layout.fieldLabels.columns / rows.")));
  });
  out = within(out, "chart", (chart) => within(rename(chart, "responsive", "autoCompact", "chart."), "events", (events) =>
    EVENTS.reduce((e, [old, now]) => rename(e, old, now, "chart.events."), events)));
  const palette = out?.chart?.colors;
  if (palette !== undefined) {
    warn("chart.colors", "colors");
    const { colors: _, ...chart } = out.chart!;
    out = { ...out, chart, colors: palette };
  }
  return within(out, "responsive", each((rule) => within(rule, "options", (o) => currentNames(o as ChartOptions))));
}
