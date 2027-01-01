/** Series in panes of their own, side by side or stacked, on one category axis. */

import type { BaseSeries } from "../../series/base.js";
import { Axis, Rect } from "../axis.js";
import { buildCanvasGrid } from "../canvas-grid.js";
import { layoutCanvas } from "../canvas-layout.js";
import { axisAt, firstAxis } from "../chart-options.js";
import { positiveLog, reachesZero } from "../chart-scales.js";
import type { BoostHit, FacetViz } from "../chart.js";
import type { AxisOptions } from "../options.js";
import { CategoryScale } from "../scale.js";
import type { Scale } from "../scale.js";
import { computeStacks } from "../stacking.js";
import { PANE_NAME_HEIGHT, rectAround } from "./shared.js";

/**
 * Series in several panes (`series.pane`): the panes stacked down (side
 * by side for horizontal bars), each with its own value axis and scale,
 * sharing the category axis, which is labelled along the bottom pane
 * (down the left of the first, for bars). Laid out by {@link layoutCanvas}
 * with each pane a leaf, as measures on a shelf are.
 */
export function renderPanes(chart: FacetViz, outer: Rect, visible: BaseSeries[], paneIds: number[]): void {
  const inverted = chart.isInverted(visible);
  const xOpts = firstAxis(chart.options.xAxis) ?? {};
  const yOpts0 = axisAt(chart.options.yAxis, 0);
  const paneOpts = chart.options.panes ?? [];
  const seriesOf = (id: number) => visible.filter((s) => (s.options.pane ?? 0) === id);
  // Each pane's value axis: the chart's, its own laid over it, titled by
  // its series unless a title is set.
  // A pane's name: its own title (panes[i].yAxis.title), else its series'.
  const nameOf = (id: number) => paneOpts[id]?.yAxis?.title?.text || seriesOf(id).map((s) => s.name).join(", ");
  // Panes across the value axis's direction are named by a header (above
  // each column, or at the left of each row) rather than an axis title,
  // leaving the panes more room.
  const layoutOpt = chart.options.layout?.paneLayout;
  const across = layoutOpt ? layoutOpt === "columns" : inverted;
  const cross = across !== inverted;
  const axisOf = (id: number): AxisOptions => {
    const own = paneOpts[id]?.yAxis ?? {};
    const merged: AxisOptions = { ...yOpts0, ...own };
    // Titled by its series only when no title is given at all: an empty
    // one keeps the title hidden.
    if (cross) merged.title = undefined; // a header names the pane
    else if (own.title?.text === undefined && yOpts0.title?.text === undefined) merged.title = { ...yOpts0.title, ...own.title, text: nameOf(id) };
    return merged;
  };
  const categories = chart.currentCategories(visible);
  const keys = paneIds.map(String);

  // Panes across (columns) or down (rows): by default along the value
  // axis, sharing the category axis. The other way (`cross`) every pane
  // has its own value axis, in the gap before it, and category labels.
  const grid = buildCanvasGrid({
    [across ? "columns" : "rows"]: [{ kind: "axis" as const, measures: keys }],
    records: [],
  });
  // The value band is as wide (tall, for bars) as the widest pane needs.
  const valueSide = inverted ? "bottom" : "left";
  const catSide = inverted ? "left" : "bottom";
  const valueBand = Math.max(...paneIds.map((id) => chart.axisReserve(axisOf(id), valueSide, chart.valueLabelWidth(seriesOf(id), axisOf(id)))));
  const catBand = chart.axisReserve(xOpts, catSide, chart.catLabelWidth(visible));
  const paneGap = chart.options.layout?.paneGap ?? 16;
  const gap = cross ? paneGap + valueBand : paneGap;
  const weights = paneIds.map((id) => paneOpts[id]?.weight ?? 1);
  const names = paneIds.map(nameOf);
  const nameTop = cross && across ? PANE_NAME_HEIGHT : 0;
  const nameLeft = cross && !across ? chart.paneNameWidth(names) : 0;
  const layout = layoutCanvas(grid, outer, {
    ...chart.fitBands(),
    axes: inverted
      ? { left: catBand + nameLeft, bottom: valueBand, right: 8, top: 6 + nameTop }
      : { left: valueBand + nameLeft, bottom: catBand, right: 8, top: 6 + nameTop },
    gap: across ? { columns: gap } : { rows: gap + nameTop },
    weights: across ? { columns: weights } : { rows: weights },
  });
  chart.canvasPlot = layout.plotArea;
  if (cross) chart.drawPaneNames(layout, names, across ? "top" : "left", (i) => axisOf(paneIds[i]).id ?? "yAxis[0]", paneIds.map((id) => `pane:${id}`));
  chart.noteCanvas(layout, outer);
  chart.noteCanvasBands(
    layout,
    inverted ? { left: xOpts, bottom: yOpts0 } : { left: yOpts0, bottom: xOpts },
    { left: inverted ? "xAxis[0]" : "yAxis[0]", right: "", top: "", bottom: inverted ? "yAxis[0]" : "xAxis[0]" },
  );
  if (layout.panes[0]) chart.gateDataLabels(layout.panes[0].rect, visible, true);

  const zeroTypes = ["column", "bar", "area", "areaspline", "errorbar", "lollipop"];
  // Every pane's points count together toward the canvas; one hover.
  const boost = chart.boostEnabled(visible, inverted);
  const hits: BoostHit[] = [];
  layout.panes.forEach((pane, i) => {
    const id = paneIds[i];
    const list = seriesOf(id);
    const opts = axisOf(id);
    const r = pane.rect;
    computeStacks(list);
    const catRange: [number, number] = inverted ? [r.y, r.y + r.height] : [r.x, r.x + r.width];
    const catScale: Scale = categories
      ? new CategoryScale({ categories, range: catRange, reversed: xOpts.reversed })
      : chart.continuousX(xOpts, chart.xNumericDomain(visible), catRange, false, inverted, chart.xMinGap(visible));
    let [lo, hi] = chart.valueDomain(list, opts);
    const preserveZeroMin = chart.hasNonNegativeZeroBasedSeries(list, lo);
    if (!positiveLog(opts) && reachesZero(opts, list.some((s) => zeroTypes.includes(s.type)))) {
      lo = Math.min(lo, 0);
      hi = Math.max(hi, 0);
    }
    const valRange: [number, number] = inverted ? [r.x, r.x + r.width] : [r.y + r.height, r.y];
    const valScale = chart.valueScale(opts, [lo, hi], valRange, true, preserveZeroMin);

    const axisLayer = chart.renderer.group({ class: "facet-axes" }, chart.renderer.root);
    const instance = `pane:${id}`;
    chart.drawPlotArea(axisLayer, r, instance);
    // The category axis is labelled once (along the last pane, down the
    // first for bars), or on every pane when they split it.
    const catLabelled = cross || (inverted ? i === 0 : i === layout.panes.length - 1);
    const catAxis = new Axis({
      renderer: chart.renderer,
      scale: catScale,
      position: catSide,
      spacingScale: chart.chromeSpacingScale(catSide),
      plot: r,
      grid: !!xOpts.gridLineWidth,
      options: catLabelled ? xOpts : { labels: { enabled: false }, ticks: false, title: undefined, lineColor: xOpts.lineColor, lineWidth: xOpts.lineWidth },
      id: xOpts.id ?? "xAxis[0]",
      instance,
    });
    catAxis.render(axisLayer);
    const valAxis = new Axis({
      renderer: chart.renderer,
      scale: valScale,
      position: valueSide,
      spacingScale: chart.chromeSpacingScale(valueSide),
      plot: r,
      grid: true,
      cross: catScale,
      options: opts,
      id: opts.id ?? "yAxis[0]",
      instance,
    });
    valAxis.render(axisLayer);

    // Every series in the pane reads on its scale (no second axis here),
    // on the pane's own canvas past the boost threshold.
    const existing = new Set(chart.renderer.drawn());
    const group = chart.groupInfo(list);
    const cctx = boost ? chart.createBoostCanvas(r) : null;
    chart.drawSeries(list, r, () => (inverted ? [valScale, catScale] : [catScale, valScale]), group, inverted, cctx, hits);
    chart.clipToPlot(r, existing);
    const aboveLayer = chart.renderer.group({ class: "facet-axes-above" }, chart.renderer.root);
    catAxis.renderAbove(aboveLayer);
    valAxis.renderAbove(aboveLayer);
  });
  if (hits.length) chart.installBoostHover(rectAround(layout.panes.map((p) => p.rect)), hits);
}
