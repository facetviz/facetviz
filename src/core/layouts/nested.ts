/** Nested categories: an x-axis of several dimensions, one pane per group. */

import { BaseSeries } from "../../series/base.js";
import { Axis, Rect } from "../axis.js";
import { buildCanvasGrid } from "../canvas-grid.js";
import { HeaderTiers, TIER_HEIGHT, categoryRotationExtent, tierWidths } from "../canvas-headers.js";
import { SPLIT_TIER_GAP, SPLIT_TIER_PITCH } from "../canvas-headers.js";
import { layoutCanvas } from "../canvas-layout.js";
import type { CanvasLayout } from "../canvas-layout.js";
import { axisAt, firstAxis } from "../chart-options.js";
import { positiveLog, reachesZero, syncedScale } from "../chart-scales.js";
import type { FacetViz } from "../chart.js";
import { LAYOUT } from "../defaults.js";
import type { AxisOptions } from "../options.js";
import { pointField } from "../point.js";
import type { Point } from "../point.js";
import { CategoryScale } from "../scale.js";
import { computeStacks } from "../stacking.js";
import { axisLabelOffset } from "./shared.js";

/**
 * The nested x axis as a canvas: the outer `dimensions` are header levels
 * and the innermost is a category axis inside each pane, one pane per
 * outer group (`xAxis.dimensions` is this shelf's old spelling). Header
 * levels sit below the panes, or above them with `opposite` (categories
 * stay below); down the left (and right) for horizontal bars.
 */
export function renderNestedPanel(chart: FacetViz, 
  outer: Rect,
  visible: BaseSeries[],
  dims: string[],
): void {
  if (!visible.length) return;
  const agg = firstAxis(chart.options.xAxis)?.aggregate ?? "sum";
  const { leaves, keys, seriesPoints } = buildNested(chart, visible, dims, agg);
  if (!keys.length) return;

  // Series carrying only their aggregated leaf points.
  const aggSeries = visible.map((s) =>
    s.withPoints(seriesPoints.get(s.index) ?? []),
  );
  // Stacks are of the leaf points, built after the series' own were.
  computeStacks(aggSeries);

  // Horizontal bars: categories and header levels run down the left (the
  // value axis along the bottom, a secondary one across the top).
  const inverted = chart.isInverted(visible);

  const yOpts0 = axisAt(chart.options.yAxis, 0);
  const yOpts1 = axisAt(chart.options.yAxis, 1);
  const onAxis = (s: BaseSeries, i: number) => (s.options.yAxis ?? 0) === i;
  const secondary = aggSeries.filter((s) => onAxis(s, 1));
  const hasSecondary = secondary.length > 0;

  const xOpts = firstAxis(chart.options.xAxis) ?? {};
  const canvas = chart.options.layout ?? {};
  const split = !!xOpts.opposite;
  // Hidden, the axis draws nothing and keeps only a 6px sliver, as a
  // plain hidden axis does.
  const catVisible = xOpts.enabled !== false;
  const levels = dims.length;
  const catLabelOffset = catVisible ? axisLabelOffset(xOpts) : 0;
  const titleOn = !!(xOpts.title?.text && xOpts.title.enabled !== false);
  const header = (l: number) => canvas.headers?.[dims[l]];
  const shown = (l: number) => catVisible && header(l)?.enabled !== false;

  const grid = buildCanvasGrid({
    [inverted ? "rows" : "columns"]: [
      ...dims.slice(0, -1).map((field) => ({ kind: "dim" as const, field })),
      { kind: "category" as const, field: dims[levels - 1] },
    ],
    records: leaves.map((l) => Object.fromEntries(dims.map((d, i) => [d, l[i]]))),
  });

  let layout: CanvasLayout;
  if (!inverted) {
    const leftSpacingScale = chart.chromeSpacingScale("left");
    const rightSpacingScale = chart.chromeSpacingScale("right");
    const valueBand = (opts: AxisOptions, list: BaseSeries[], scale: number) =>
      typeof opts.size === "number" ? opts.size : LAYOUT.tickLength + 8 + axisLabelOffset(opts) + chart.valueLabelWidth(list, opts) +
      (opts.title?.text && opts.title.enabled !== false
        ? 18 + ((opts.title.margin ?? 8 * scale) - 8) + Math.max(0, opts.title.offset ?? 0)
        : 0);
    const rotExtra = categoryRotationExtent(leaves, xOpts.labels?.rotation ?? 0);
    const sepExtra = split ? Math.max(0, levels - 2) * SPLIT_TIER_GAP : 0;
    const titleBand = catVisible
      ? 12 + sepExtra + (titleOn
        ? 30 + ((xOpts.title!.margin ?? LAYOUT.axisTitleGap * chart.chromeSpacingScale("bottom")) - LAYOUT.axisTitleGap) +
          Math.max(0, xOpts.title!.offset ?? 0)
        : 0)
      : 0;
    const topExtra = catVisible && split ? 8 : 0;
    const area = { x: outer.x, y: outer.y + topExtra, width: outer.width, height: outer.height - topExtra - titleBand };
    layout = layoutCanvas(grid, area, {
      ...chart.fitBands(),
      axes: {
        left: valueBand(yOpts0, aggSeries.filter((s) => onAxis(s, 0)), leftSpacingScale),
        right: hasSecondary ? valueBand(yOpts1, secondary, rightSpacingScale) : 8,
        top: catVisible && split ? LAYOUT.tickLength + catLabelOffset : 6,
        bottom: catVisible ? LAYOUT.tickLength + catLabelOffset + TIER_HEIGHT + rotExtra : 6,
      },
      columnHeaders: dims.slice(0, -1).map((_, l) =>
        shown(l) ? header(l)?.size ?? (split ? SPLIT_TIER_PITCH : TIER_HEIGHT) : 0,
      ),
      columnHeaderSide: split ? "top" : "bottom",
    });
    chart.noteCanvas(layout, area);
  } else {
    const bottomSpacingScale = chart.chromeSpacingScale("bottom");
    const valueBand = (opts: AxisOptions, scale: number) =>
      typeof opts.size === "number" ? opts.size : LAYOUT.defaultBottomAxisHeight + axisLabelOffset(opts) +
      (opts.title?.text && opts.title.enabled !== false
        ? 32 + ((opts.title.margin ?? LAYOUT.axisTitleGap * scale) - 14) + Math.max(0, opts.title.offset ?? 0)
        : 0);
    const widths = tierWidths(leaves);
    const titleW = titleOn
      ? 22 + ((xOpts.title!.margin ?? 16 * chart.chromeSpacingScale("left")) - 14) + Math.max(0, xOpts.title!.offset ?? 0)
      : 0;
    const leftExtra = catVisible ? 8 + titleW : 0;
    const rightExtra = catVisible && split ? 8 : 0;
    const area = { x: outer.x + leftExtra, y: outer.y, width: outer.width - leftExtra - rightExtra, height: outer.height };
    layout = layoutCanvas(grid, area, {
      ...chart.fitBands(),
      axes: {
        left: catVisible ? LAYOUT.tickLength + catLabelOffset + widths[levels - 1] : 6,
        right: catVisible && split ? LAYOUT.tickLength + catLabelOffset : 8,
        top: hasSecondary ? valueBand(yOpts1, chart.chromeSpacingScale("top")) : 6,
        bottom: valueBand(yOpts0, bottomSpacingScale),
      },
      rowHeaders: dims.slice(0, -1).map((_, l) => (shown(l) ? header(l)?.size ?? widths[l] : 0)),
      rowHeaderSide: split ? "right" : "left",
    });
    chart.noteCanvas(layout, area);
  }
  const plot = layout.plotArea;
  chart.gateDataLabels(plot, visible);
  chart.noteCanvasBands(layout, {
    left: inverted ? (catVisible ? xOpts : undefined) : yOpts0,
    right: !inverted && hasSecondary ? yOpts1 : undefined,
    top: inverted && hasSecondary ? yOpts1 : undefined,
    bottom: inverted ? yOpts0 : catVisible ? xOpts : undefined,
  }, { left: inverted ? "xAxis[0]" : "yAxis[0]", right: "yAxis[1]", top: "yAxis[1]", bottom: inverted ? "yAxis[0]" : "xAxis[0]" });

  // One category scale across every pane: the value axes' plot lines find
  // their groups on it, and the header levels their category positions.
  // Panes take shares by their number of categories, so each pane's own
  // scale has this same step.
  const catScale = new CategoryScale({
    categories: keys,
    range: inverted ? [plot.y, plot.y + plot.height] : [plot.x, plot.x + plot.width],
  });
  const valueRange: [number, number] = inverted ? [plot.x, plot.x + plot.width] : [plot.y + plot.height, plot.y];
  const scaleFor = (list: BaseSeries[], opts: AxisOptions) => {
    const domainSeries = list.length ? list : aggSeries;
    let [lo, hi] = chart.valueDomain(domainSeries, opts);
    const preserveZeroMin = chart.hasNonNegativeZeroBasedSeries(domainSeries, lo);
    if (!positiveLog(opts) && reachesZero(opts, true)) {
      lo = Math.min(lo, 0);
      hi = Math.max(hi, 0);
    }
    return chart.valueScale(opts, [lo, hi], valueRange, true, preserveZeroMin);
  };
  const synced = hasSecondary && yOpts1.sync === true;
  const valScale0 = scaleFor(synced ? aggSeries : aggSeries.filter((s) => onAxis(s, 0)), yOpts0);
  const valScale1 = !hasSecondary ? valScale0 : synced ? syncedScale(valScale0, valueRange) : scaleFor(secondary, yOpts1);

  const axisLayer = chart.renderer.group({ class: "facet-axes" }, chart.renderer.root);
  const valAxis0 = new Axis({
    renderer: chart.renderer,
    scale: valScale0,
    position: inverted ? "bottom" : "left",
    spacingScale: chart.chromeSpacingScale(inverted ? "bottom" : "left"),
    plot,
    cross: catScale,
    options: yOpts0,
    grid: true,
    id: "yAxis[0]",
  });
  valAxis0.render(axisLayer);
  // Each goes in first, so draw the last pane first to keep pane order.
  for (const pane of [...layout.panes].reverse())
    chart.drawPlotArea(axisLayer, pane.rect, layout.panes.length > 1 ? pane.key : undefined);
  let valAxis1: Axis | undefined;
  if (hasSecondary) {
    valAxis1 = new Axis({
      renderer: chart.renderer,
      scale: valScale1,
      position: inverted ? "top" : "right",
      spacingScale: chart.chromeSpacingScale(inverted ? "top" : "right"),
      plot,
      cross: catScale,
      options: yOpts1,
      grid: false,
      id: "yAxis[1]",
    });
    valAxis1.render(axisLayer);
  }
  if (catVisible) {
    new HeaderTiers({
      renderer: chart.renderer,
      id: xOpts.id ?? "xAxis[0]",
      layout,
      cells: inverted ? layout.headers.rows : layout.headers.columns,
      fields: dims,
      leaves,
      leafCenter: (i) => catScale.scale(keys[i]),
      step: catScale.fullStep(),
      plot,
      vertical: inverted,
      split,
      axis: xOpts,
      canvas,
      spacingScale: chart.chromeSpacingScale(inverted ? "left" : "bottom"),
    }).render(axisLayer);
  }

  // Each pane draws its own categories' points on its own category scale,
  // so a line stops at its group's edge. Series by series, so marks keep
  // their series order.
  const group = chart.groupInfo(aggSeries);
  const track = inverted ? grid.rows : grid.columns;
  const panes = layout.panes.map((pane) => {
    const leaf = track.leaves[inverted ? pane.row : pane.column];
    const keys = (leaf.categories ?? []).map((c) => [...leaf.values, c].map((v) => v ?? "").join("\u0000"));
    const r = pane.rect;
    return {
      rect: r,
      keys: new Set(keys),
      scale: new CategoryScale({ categories: keys, range: inverted ? [r.y, r.y + r.height] : [r.x, r.x + r.width] }),
    };
  });
  const existing = new Set(chart.renderer.drawn());
  for (const s of aggSeries) {
    const valScale = onAxis(s, 1) ? valScale1 : valScale0;
    for (const pane of panes) {
      const points = s.points.filter((p) => pane.keys.has(String(p.x)));
      if (!points.length) continue;
      const ctx = chart.seriesContext(
        s,
        pane.rect,
        inverted ? valScale : pane.scale,
        inverted ? pane.scale : valScale,
        group,
        inverted,
        false,
      );
      chart.renderSeries(s.withPoints(points), ctx);
    }
  }
  // Clip series content to the plot — a zero-anchored column's baseline is
  // always drawn at true zero, which can land well outside the plot when
  // `yAxis.min` clips the visible domain above it; without this the bar
  // spills straight through the axis labels to the bottom of the chart.
  chart.clipToPlot(plot, existing);

  // Plot lines flagged `zIndex: 'above'` paint on top of the series.
  const aboveLayer = chart.renderer.group(
    { class: "facet-axes-above" },
    chart.renderer.root,
  );
  valAxis0.renderAbove(aboveLayer);
  valAxis1?.renderAbove(aboveLayer);
}

/**
 * Collapse each series' points into one aggregated value per unique
 * combination of `dims`. Leaves are ordered so that outer dimensions form
 * contiguous groups, and both the outer groups and each group's inner
 * values are ordered by first appearance in the data (not sorted
 * alphabetically) — see the ordering note below.
 */
function buildNested(chart: FacetViz, 
  visible: BaseSeries[],
  dims: string[],
  agg: "sum" | "avg" | "count" | "min" | "max",
): {
  leaves: string[][];
  keys: string[];
  seriesPoints: Map<number, Point[]>;
} {
  // First-seen order for each dimension value, keyed by the values of the
  // levels above it (its "parent group"). Level 0 has a single implicit
  // parent (the whole dataset), so it's still one global order — but
  // levels below it can order their values differently per parent group,
  // matching the order that group's own data appeared in.
  const orderByPrefix: Array<Map<string, Map<string, number>>> = dims.map(
    () => new Map(),
  );
  const tuples = new Map<string, string[]>();
  for (const s of visible) {
    for (const p of s.points) {
      const tuple = dims.map((d) => String(pointField(p.options, d) ?? ""));
      let prefix = "";
      tuple.forEach((v, lvl) => {
        let scoped = orderByPrefix[lvl].get(prefix);
        if (!scoped) {
          scoped = new Map();
          orderByPrefix[lvl].set(prefix, scoped);
        }
        if (!scoped.has(v)) scoped.set(v, scoped.size);
        prefix = prefix + "\u0000" + v;
      });
      tuples.set(tuple.join("\u0000"), tuple);
    }
  }
  const leaves = [...tuples.values()].sort((a, b) => {
    let prefix = "";
    for (let lvl = 0; lvl < dims.length; lvl++) {
      const scoped = orderByPrefix[lvl].get(prefix)!;
      const d = scoped.get(a[lvl])! - scoped.get(b[lvl])!;
      if (d !== 0) return d;
      prefix = prefix + "\u0000" + a[lvl];
    }
    return 0;
  });
  const keys = leaves.map((l) => l.join("\u0000"));
  const keyIndex = new Map(keys.map((k, i) => [k, i]));

  const seriesPoints = new Map<number, Point[]>();
  for (const s of visible) {
    // A point with no value draws no mark, though its leaf keeps its
    // place on the axis.
    const buckets = new Map<string, Point[]>();
    for (const p of s.points) {
      if (p.y == null) continue;
      const key = dims.map((d) => String(pointField(p.options, d) ?? "")).join("\u0000");
      (buckets.get(key) ?? buckets.set(key, []).get(key)!).push(p);
    }
    const pts: Point[] = [];
    for (const [key, group] of buckets) {
      const i = keyIndex.get(key)!;
      const y = chart.aggregate(group.map((p) => p.y ?? 0), agg);
      // A leaf of one point keeps that point's own options, so tooltips
      // and events still see them.
      const own = group.length === 1 ? group[0].options : {};
      pts.push({
        x: key,
        index: i,
        y,
        name: leaves[i].join(" / "),
        options: { ...own, y },
      });
    }
    pts.sort((a, b) => a.index - b.index);
    seriesPoints.set(s.index, pts);
  }
  return { leaves, keys, seriesPoints };
}
