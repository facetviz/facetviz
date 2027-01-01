/** Small multiples: one panel per row and column of `trellis`. */

import { BaseSeries } from "../../series/base.js";
import { Axis, Rect, subLabelHeight } from "../axis.js";
import { buildCanvasGrid } from "../canvas-grid.js";
import { layoutCanvas } from "../canvas-layout.js";
import type { CanvasLayout, CanvasPlacedCell } from "../canvas-layout.js";
import { axisAt, firstAxis } from "../chart-options.js";
import { positiveLog, reachesZero, syncedScale } from "../chart-scales.js";
import type { BoostHit, FacetViz } from "../chart.js";
import { FONTS, LAYOUT } from "../defaults.js";
import type { AxisOptions, LayoutBandOptions, LayoutDividerOptions, LayoutOptions, TrellisOptions } from "../options.js";
import { CategoryScale, LinearScale, Scale } from "../scale.js";
import { computeStacks } from "../stacking.js";
import { THEME } from "../theme.js";
import { formatString, sanitizeStyle } from "../utils.js";
import { PANE_NAME_HEIGHT, axisLabelOffset, rectAround } from "./shared.js";

/**
 * Small multiples on the canvas: the `trellis` rows and columns fields are
 * header levels (`trellis` is this shelf's old spelling) and every row ×
 * column value pair is a pane holding its own copy of the chart, laid out
 * by {@link layoutCanvas}. Value axes run down the left of each pane row
 * (along the bottom of each pane column for horizontal bars), category
 * axes along the bottom row; with `table: false` every pane has both.
 * `sharedY: false` is the value axis's `range.mode: 'independent'`.
 */
export function renderSmallMultiples(chart: FacetViz, outer: Rect, t: TrellisOptions): void {
  const colDim = t.columns;
  const rowDim = t.rows;
  const allVisible = chart.series.filter((s) => s.visible && s.points.length);
  if (!allVisible.length) return;
  const categories = chart.currentCategories(allVisible);
  const xOpts = firstAxis(chart.options.xAxis) ?? {};
  const yOpts0 = axisAt(chart.options.yAxis, 0);
  const canvas = chart.options.layout ?? {};
  // Horizontal bars: categories down the left of each pane, values along
  // the bottom, the same swap `renderPanel` applies.
  const inverted = chart.isInverted(allVisible);

  // Dual axis: series on `yAxis: 1` read on their own scale down the right
  // (not for horizontal bars).
  const onSecondary = (s: BaseSeries) => (s.options.yAxis ?? 0) === 1;
  const secondaryVisible = allVisible.filter(onSecondary);
  const hasSecondary = !inverted && secondaryVisible.length > 0;
  const primaryVisible = hasSecondary ? allVisible.filter((s) => !onSecondary(s)) : allVisible;
  const yOpts1 = hasSecondary ? axisAt(chart.options.yAxis, 1) : undefined;
  const synced = hasSecondary && yOpts1?.sync === true;
  const repeat = t.table === false;
  const independent = yOpts0.range?.mode === "independent" || t.sharedY === false;

  // Series in panes (`series.pane`): each pane a measure leaf, innermost
  // on Rows or Columns (`layout.paneLayout`; down for vertical charts,
  // across for bars), its own value scale shared across the panels.
  const paneIds = [...new Set(allVisible.map((s) => s.options.pane ?? 0))].sort((a, b) => a - b);
  const measured = paneIds.length > 1;
  const measuresAcross = measured && (canvas.paneLayout ? canvas.paneLayout === "columns" : inverted);
  // Measures across the value axis's direction: each measure pane labels
  // its own value axis, in a wider gap before it.
  const cross = measured && measuresAcross !== inverted;
  const measureItem = { kind: "axis" as const, measures: paneIds.map(String) };
  const paneOf = (p: { rowMeasure?: string; columnMeasure?: string }) => Number(p.rowMeasure ?? p.columnMeasure ?? 0);

  // Points without a value of a split field belong to no pane.
  const records = allVisible
    .flatMap((s) => s.points.map((p) => p.options as Record<string, unknown>))
    .filter((r) => (!rowDim || r[rowDim] != null) && (!colDim || r[colDim] != null));
  const grid = buildCanvasGrid({
    rows: [...(rowDim ? [{ kind: "dim" as const, field: rowDim, ...(t.rowOrder ? { sort: t.rowOrder } : {}) }] : []), ...(measured && !measuresAcross ? [measureItem] : [])],
    columns: [...(colDim ? [{ kind: "dim" as const, field: colDim, ...(t.columnOrder ? { sort: t.columnOrder } : {}) }] : []), ...(measuresAcross ? [measureItem] : [])],
    records,
  });
  const paneSeries = new Map(
    grid.panes.map((p) => {
      const filter: Record<string, unknown> = {};
      if (rowDim) filter[rowDim] = grid.rows.leaves[p.row].values[0];
      if (colDim) filter[colDim] = grid.columns.leaves[p.column].values[0];
      const id = paneOf(p);
      return [
        p.key,
        chart.series
          .filter((s) => !measured || (s.options.pane ?? 0) === id)
          .map((s) => s.filterByDimensions(filter))
          .filter((s) => s.visible && s.points.length),
      ];
    }),
  );
  // Stack every pane before reading value ranges, so a stack's summed
  // height is what the axis sees (panes never share points).
  for (const list of paneSeries.values()) computeStacks(list);

  // Value ranges: one for all panes, or one per pane row (column, for bars).
  const zeroTypes = ["column", "bar", "area", "areaspline", "lollipop"];
  const rangeOf = (list: BaseSeries[], opts: AxisOptions): [number, number] => {
    let [lo, hi] = chart.valueDomain(list, opts);
    if (!positiveLog(opts) && reachesZero(opts, list.some((s) => zeroTypes.includes(s.type)))) {
      lo = Math.min(lo, 0);
      hi = Math.max(hi, 0);
    }
    return [lo, hi];
  };
  const primaryDomainSeries = primaryVisible.length && !synced ? primaryVisible : allVisible;
  const preserveZeroMin = chart.hasNonNegativeZeroBasedSeries(
    primaryDomainSeries,
    chart.valueDomain(primaryDomainSeries, yOpts0)[0],
  );
  const shared = rangeOf(primaryDomainSeries, yOpts0);
  // Independent: per pane when every pane has its own axes, else per row.
  const trackRange = new Map<string, [number, number]>();
  const valueRange = (row: number, column: number): [number, number] => {
    if (!independent) return shared;
    const inTrack = (p: { row: number; column: number }) =>
      repeat ? p.row === row && p.column === column : inverted ? p.column === column : p.row === row;
    const track = repeat ? `${row}:${column}` : String(inverted ? column : row);
    let r = trackRange.get(track);
    if (!r) {
      const list = grid.panes
        .filter(inTrack)
        .flatMap((p) => paneSeries.get(p.key) ?? [])
        .filter((s) => synced || !onSecondary(s));
      r = list.length ? rangeOf(list, yOpts0) : shared;
      trackRange.set(track, r);
    }
    return r;
  };
  // A measure pane's value axis: the chart's with the pane's own laid
  // over it, untitled (a header names the measure); one range for the
  // measure across every panel.
  const paneOpts = chart.options.panes ?? [];
  const measureAxis = (id: number): AxisOptions => ({ ...yOpts0, ...(paneOpts[id]?.yAxis ?? {}), title: undefined });
  const measureName = (id: number) =>
    paneOpts[id]?.yAxis?.title?.text || [...new Set(allVisible.filter((s) => (s.options.pane ?? 0) === id).map((s) => s.name))].join(", ");
  const measureOfPane = new Map(grid.panes.map((p) => [p.key, paneOf(p)]));
  const measureRanges = new Map<number, [number, number]>();
  const measureRange = (id: number): [number, number] => {
    let r = measureRanges.get(id);
    if (!r) {
      const list = grid.panes.filter((p) => paneOf(p) === id).flatMap((p) => paneSeries.get(p.key) ?? []);
      r = list.length ? rangeOf(list, measureAxis(id)) : shared;
      measureRanges.set(id, r);
    }
    return r;
  };
  const secondaryRange = hasSecondary && yOpts1 ? rangeOf(secondaryVisible, yOpts1) : undefined;
  const secondaryPreservesZeroMin = !!secondaryRange && chart.hasNonNegativeZeroBasedSeries(
    secondaryVisible,
    chart.valueDomain(secondaryVisible, yOpts1!)[0],
  );

  // Bands. The left axis (values, or categories for bars) keeps its title
  // in every pane row; the bottom axis's title is drawn once, below.
  const leftOpts = inverted ? xOpts : yOpts0;
  const bottomOpts = inverted ? yOpts0 : xOpts;
  const titleRoom = (o: AxisOptions | undefined) =>
    o?.title?.text && o.title.enabled !== false
      ? 18 + Math.max(0, (o.title.margin ?? 8) - 8) + Math.max(0, o.title.offset ?? 0)
      : 0;
  // Measures in rows are named at the left of each row, before its labels.
  const leaves = measuresAcross ? grid.columns.leaves : grid.rows.leaves;
  const measureNames = measured ? leaves.map((l) => measureName(Number(l.measure ?? 0))) : [];
  const nameLeft = measured && !measuresAcross ? chart.paneNameWidth(measureNames) : 0;
  // Measure names at the left of value-axis rows stand for the value
  // axis's title: it isn't drawn as well, nor room kept for it.
  const leftNamed = nameLeft > 0 && !inverted;
  const nameTop = measuresAcross ? PANE_NAME_HEIGHT : 0;
  const leftBand = (leftOpts.size ?? LAYOUT.tickLength + 8 + axisLabelOffset(leftOpts) +
    (!inverted
      ? chart.valueLabelWidth(primaryVisible, yOpts0)
      : categories
        ? chart.catLabelWidth(allVisible)
        // Bars placed at numbers: those numbers up the side.
        : chart.numberLabelWidth(chart.xNumericDomain(allVisible), xOpts)) + (leftNamed ? 0 : titleRoom(leftOpts))) + nameLeft;
  const rightBand = hasSecondary && yOpts1
    ? yOpts1.size ?? LAYOUT.tickLength + 8 + axisLabelOffset(yOpts1) + chart.valueLabelWidth(secondaryVisible, yOpts1) + titleRoom(yOpts1)
    : 0;
  // Room for a second line of labels when some won't fit their slot on
  // one (labels.wrap): the slot as the panes would roughly share the width.
  const wrapRoom = (() => {
    if (inverted || !xOpts.labels?.wrap || !categories?.length) return 0;
    const columnsCount = Math.max(1, grid.columns.leaves.length);
    const slot = (outer.width - leftBand - rightBand) / (columnsCount * categories.length) - 6;
    const font = { ...FONTS.axisLabel, ...sanitizeStyle(xOpts.labels?.style) };
    const tooWide = categories.some((c) => String(c).includes(" ") && chart.renderer.measureText(String(c), font).width > slot);
    return tooWide ? Math.round((parseFloat(font["font-size"] ?? "11") || 11) * 1.15) : 0;
  })();
  // And for a line under each label (labels.subLabel).
  const subRoom = !inverted && xOpts.labels?.subLabel && categories?.length
    ? subLabelHeight(xOpts, parseFloat({ ...FONTS.axisLabel, ...sanitizeStyle(xOpts.labels?.style) }["font-size"] ?? "11") || 11, categories)
    : 0;
  const bottomBand = bottomOpts.size ?? LAYOUT.defaultBottomAxisHeight + axisLabelOffset(bottomOpts) + wrapRoom + subRoom;
  const bottomTitle = bottomOpts.title?.text && bottomOpts.title.enabled !== false ? bottomOpts.title : undefined;
  const bottomTitleH = bottomTitle ? 18 + Math.max(0, bottomTitle.offset ?? 0) : 0;

  // Header levels, and a row above them for the split fields' names.
  const headerOn = (f: string | undefined) => !!f && canvas.headers?.[f]?.enabled !== false;
  const namesOn = (colDim && canvas.fieldLabels?.columns?.enabled !== false) ||
    (rowDim && canvas.fieldLabels?.rows?.enabled !== false);
  const nameRowH = namesOn ? 16 : 0;
  // Row headers as wide as their widest (bold) value or the field's name.
  const headerFont = { ...FONTS.axisLabel, ...sanitizeStyle(canvas.headers?.[rowDim ?? ""]?.label?.style) };
  const rowHeaderW = !headerOn(rowDim) ? 0 : canvas.headers?.[rowDim!]?.size ?? Math.max(
    32,
    chart.renderer.measureText(rowDim!, FONTS.axisLabel).width + 8,
    ...grid.rows.leaves.map((l) => chart.renderer.measureText(String(l.values[0] ?? ""), headerFont).width + 12),
  );
  const colHeaderH = !headerOn(colDim) ? 0 : canvas.headers?.[colDim!]?.size ?? 20;
  const gap = t.gap ?? (repeat ? 16 : 0);
  const area = { x: outer.x, y: outer.y + nameRowH, width: outer.width, height: outer.height - nameRowH - bottomTitleH };
  const layout = layoutCanvas(grid, area, {
    ...chart.fitBands(),
    rowHeaders: rowDim ? [rowHeaderW] : [],
    columnHeaders: colDim ? [colHeaderH] : [],
    axes: { left: leftBand, right: rightBand, top: (colDim ? 0 : 6) + nameTop, bottom: bottomBand },
    // Repeated axes sit in the gaps between panes.
    gap: {
      columns: gap + (repeat || (cross && !inverted) ? leftBand + rightBand : 0),
      rows: gap + (repeat || (cross && inverted) ? bottomBand : 0),
    },
  });
  chart.canvasPlot = layout.plotArea;
  chart.noteCanvas(layout, area);
  chart.noteCanvasBands(layout, {
    left: leftOpts,
    right: hasSecondary ? yOpts1 : undefined,
    bottom: bottomOpts,
  }, { left: inverted ? "xAxis[0]" : "yAxis[0]", right: "yAxis[1]", top: "", bottom: inverted ? "yAxis[0]" : "xAxis[0]" });
  const first = layout.panes[0]?.rect;
  if (first) chart.gateDataLabels(first, chart.series);

  drawSmallMultipleHeaders(chart, layout, { colDim, rowDim, outer, area, nameRowH, canvas });
  if (measured) chart.drawPaneNames(layout, measureNames, measuresAcross ? "top" : "left", () => yOpts0.id ?? "yAxis[0]", []);

  // With no gap, each pane's top value tick would sit on the divider above.
  const dropLastTick = (sc: Scale, range: [number, number]): Scale => {
    if (repeat || gap > 0 || !(sc instanceof LinearScale)) return sc;
    const ticks = sc.ticks();
    return ticks.length > 1 ? new LinearScale({ domain: sc.domain, range, ticks: ticks.slice(0, -1) }) : sc;
  };
  const lastRow = grid.rows.leaves.length - 1;
  const lastColumn = grid.columns.leaves.length - 1;
  // With several pane rows the left axis's title is drawn by the chart in
  // every row, cut to the row's height: the axis's own would run over
  // into the next row.
  const leftOnce = lastRow > 0;

  // On the canvas past the boost threshold, counting every panel's points
  // together; one hover for all of them.
  const boost = chart.boostEnabled([...paneSeries.values()].flat(), inverted);
  const hits: BoostHit[] = [];
  for (const pane of layout.panes) {
    const cell = pane.rect;
    const { row, column } = pane;
    const cellSeries = paneSeries.get(pane.key) ?? [];
    const catRange: [number, number] = inverted ? [cell.y, cell.y + cell.height] : [cell.x, cell.x + cell.width];
    const catScale = categories
      ? new CategoryScale({ categories, range: catRange })
      : chart.continuousX(xOpts, chart.xNumericDomain(t.sharedX === false && cellSeries.length ? cellSeries : allVisible), catRange, !inverted && lastColumn > 0, inverted, chart.xMinGap(allVisible));
    const valRange: [number, number] = inverted ? [cell.x, cell.x + cell.width] : [cell.y + cell.height, cell.y];
    const measureId = measureOfPane.get(pane.key) ?? 0;
    // Plot lines and bands of one panel (`panel`) are left out of the others.
    const here: Record<string, string> = {};
    if (rowDim) here[rowDim] = String(grid.rows.leaves[row]?.values[0] ?? "");
    if (colDim) here[colDim] = String(grid.columns.leaves[column]?.values[0] ?? "");
    const inPanel = (o: { panel?: Record<string, string> }) => !o.panel || Object.entries(o.panel).every(([f, v]) => here[f] === String(v));
    const panelOnly = (o: AxisOptions): AxisOptions =>
      !o.plotLines?.some((l) => l.panel) && !o.plotBands?.some((b) => b.panel)
        ? o
        : { ...o, plotLines: o.plotLines?.filter(inPanel), plotBands: o.plotBands?.filter(inPanel) };
    // Short panes still get a few ticks to read values by: about one per
    // 28px of the pane (one more where the top tick is dropped below), or
    // across a bar chart's, one per 70px.
    const paneSpan = inverted ? cell.width : cell.height;
    const ticksFor = (o: AxisOptions): AxisOptions =>
      o.tickCount != null || o.tickInterval != null
        ? o
        : inverted
          // Across a narrow pane, labels need more room than up a short one.
          ? { ...o, tickCount: Math.max(2, Math.min(6, Math.round(paneSpan / 70))) }
          : { ...o, tickCount: Math.max(3, Math.min(6, Math.round(paneSpan / 28))) + (repeat || gap > 0 ? 0 : 1) };
    const valOpts = panelOnly(ticksFor(measured ? measureAxis(measureId) : yOpts0));
    const valScale = dropLastTick(
      chart.valueScale(valOpts, measured ? measureRange(measureId) : valueRange(row, column), valRange, true, preserveZeroMin),
      valRange,
    );
    const rightRange: [number, number] = [cell.y + cell.height, cell.y];
    const valScale2 = !hasSecondary || !yOpts1
      ? undefined
      : synced
        ? syncedScale(valScale, rightRange)
        : dropLastTick(chart.valueScale(yOpts1, secondaryRange!, rightRange, true, secondaryPreservesZeroMin), rightRange);
    const xScale = inverted ? valScale : catScale;
    const yScale = inverted ? catScale : valScale;

    const axisLayer = chart.renderer.group({ class: "facet-axes" }, chart.renderer.root);
    chart.drawPlotArea(axisLayer, cell, pane.key);
    const leftLabelled = repeat || column === 0;
    const bottomLabelled = repeat || row === lastRow;
    const catLabelled = inverted ? leftLabelled : bottomLabelled;
    const valLabelled = cross || (inverted ? bottomLabelled : leftLabelled);
    // An axis drawn for its grid alone: no labels, line or tick marks
    // (they would sit on the dividers between panes).
    const bare = { labels: { enabled: false }, lineWidth: 0, ticks: false };
    // A bare axis keeps what it draws across the plot: its grid lines
    // (major and minor, between categories too) and plot lines and bands.
    const bareOf = (o: AxisOptions | undefined): AxisOptions => ({
      ...bare,
      gridLineWidth: o?.gridLineWidth,
      gridLineColor: o?.gridLineColor,
      gridLineDashStyle: o?.gridLineDashStyle,
      gridLinePlacement: o?.gridLinePlacement,
      minorTickInterval: o?.minorTickInterval,
      minorGridLineWidth: o?.minorGridLineWidth,
      minorGridLineColor: o?.minorGridLineColor,
      minorGridLineDashStyle: o?.minorGridLineDashStyle,
      plotLines: o?.plotLines,
      plotBands: o?.plotBands,
      zeroLine: o?.zeroLine,
      alternateGridColor: o?.alternateGridColor,
    });

    // Category axis: labelled along the bottom row (down the left column
    // for bars); its grid lines only when asked for.
    const catAxis = new Axis({
      renderer: chart.renderer,
      scale: catScale,
      position: inverted ? "left" : "bottom",
      spacingScale: chart.chromeSpacingScale(inverted ? "left" : "bottom"),
      plot: cell,
      grid: !!xOpts.gridLineWidth,
      options: catLabelled
        ? { ...panelOnly(xOpts), ticks: false, ...(inverted && !leftOnce ? {} : { title: undefined }) }
        : bareOf(panelOnly(xOpts)),
      id: xOpts.id ?? "xAxis[0]",
      instance: pane.key,
    });
    catAxis.render(axisLayer);
    const valAxis = new Axis({
      renderer: chart.renderer,
      scale: valScale,
      position: inverted ? "bottom" : "left",
      spacingScale: chart.chromeSpacingScale(inverted ? "bottom" : "left"),
      plot: cell,
      grid: true,
      cross: catScale,
      options: valLabelled ? (inverted || leftOnce ? { ...valOpts, title: undefined } : valOpts) : bareOf(valOpts),
      id: yOpts0.id ?? "yAxis[0]",
      instance: pane.key,
    });
    valAxis.render(axisLayer);
    let rightAxis: Axis | undefined;
    if (valScale2 && yOpts1) {
      rightAxis = new Axis({
        renderer: chart.renderer,
        scale: valScale2,
        position: "right",
        spacingScale: chart.chromeSpacingScale("right"),
        plot: cell,
        grid: false,
        cross: catScale,
        options: repeat || column === lastColumn ? panelOnly(yOpts1) : { ...bareOf(panelOnly(yOpts1)), gridLineWidth: 0, minorTickInterval: undefined },
        id: yOpts1.id ?? "yAxis[1]",
        instance: pane.key,
      });
      rightAxis.render(axisLayer);
    }

    if (cellSeries.length) {
      const group = chart.groupInfo(cellSeries);
      // Each panel paints on its own canvas, over its own rectangle.
      const cctx = boost ? chart.createBoostCanvas(cell) : null;
      chart.drawSeries(cellSeries, cell, (s) => [xScale, valScale2 && onSecondary(s) ? valScale2 : yScale], group, inverted, cctx, hits);
    }

    // Plot lines flagged `zIndex: 'above'` paint on top of this pane's series.
    const aboveLayer = chart.renderer.group({ class: "facet-axes-above" }, chart.renderer.root);
    catAxis.renderAbove(aboveLayer);
    valAxis.renderAbove(aboveLayer);
    rightAxis?.renderAbove(aboveLayer);
  }

  if (hits.length) chart.installBoostHover(rectAround(layout.panes.map((p) => p.rect)), hits);

  // The left axis's title in every pane row, centred on it and cut short
  // (the full title on hover) where the row is shorter than the title.
  // A category title (bars) goes after the measure names, not under them.
  const leftTitle = !leftNamed && leftOpts.title?.text && leftOpts.title.enabled !== false ? leftOpts.title : undefined;
  if (leftOnce && leftTitle?.text) {
    const font = { ...FONTS.axisTitle, ...sanitizeStyle(leftTitle.style) };
    const x = layout.plotArea.x - leftBand + nameLeft + 12 - Math.max(0, leftTitle.offset ?? 0);
    for (const row of layout.rows) {
      const y = row.y + row.height / 2;
      let text: string = leftTitle.text;
      while (text.length > 1 && chart.renderer.measureText(text, font).width > row.height - 8) text = text.slice(0, -2) + "…";
      const el = chart.renderer.text(text, x, y, { "text-anchor": "middle", transform: `rotate(-90 ${x} ${y})`, ...font }, chart.renderer.root);
      if (text !== leftTitle.text) el.appendChild(Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "title"), { textContent: leftTitle.text }));
      el.setAttribute("data-fv-kind", "axisTitle");
      el.setAttribute("data-fv-id", (inverted ? xOpts.id : yOpts0.id) ?? (inverted ? "xAxis[0]" : "yAxis[0]"));
    }
  }

  // The bottom axis's title, once, centred under the panes.
  if (bottomTitle?.text) {
    const p = layout.plotArea;
    const el = chart.renderer.text(
      bottomTitle.text,
      p.x + p.width / 2,
      p.y + p.height + bottomBand + 14 + Math.max(0, bottomTitle.offset ?? 0),
      { "text-anchor": "middle", ...FONTS.axisTitle, ...sanitizeStyle(bottomTitle.style) },
      chart.renderer.root,
    );
    el.setAttribute("data-fv-kind", "axisTitle");
    el.setAttribute("data-fv-id", (inverted ? yOpts0.id : xOpts.id) ?? (inverted ? "yAxis[0]" : "xAxis[0]"));
  }
}

/**
 * The small multiples' header levels (a cell per value, `data-fv-kind`
 * header), the split fields' names above them, banding, and the dividers
 * between pane rows and columns through the headers and the panes.
 */
function drawSmallMultipleHeaders(chart: FacetViz, 
  layout: CanvasLayout,
  o: { colDim?: string; rowDim?: string; outer: Rect; area: Rect; nameRowH: number; canvas: LayoutOptions },
): void {
  const { colDim, rowDim, outer, area, nameRowH, canvas } = o;
  const g = chart.renderer.group({ class: "facet-trellis-headers" }, chart.renderer.root);
  const plot = layout.plotArea;
  const label = { ...FONTS.axisLabel, fill: THEME.axis.labelColor };
  const mark = (el: SVGElement, kind: string, id: string, path?: string) => {
    el.setAttribute("data-fv-kind", kind);
    el.setAttribute("data-fv-id", id);
    if (path !== undefined) el.setAttribute("data-fv-path", path);
  };
  const headerStyle = (f: string) => sanitizeStyle(canvas.headers?.[f]?.label?.style);
  const headerText = (f: string, v: string | null) => {
    const fmt = canvas.headers?.[f]?.label?.format;
    return fmt ? formatString(fmt, { value: v ?? "" }) : String(v ?? "");
  };

  // Banding: every other pane row / column, in the panes and its header.
  const bands = chart.renderer.group({ class: "facet-canvas-bands" }, g);
  const band = (opts: LayoutBandOptions | undefined, cells: CanvasPlacedCell[], across: boolean) => {
    if (!opts || (!opts.color && !opts.headerColor)) return;
    const size = Math.max(1, Math.floor(opts.size ?? 1));
    cells.forEach((c, i) => {
      if (i % (2 * size) < size) return;
      const r = c.rect;
      if (opts.color)
        chart.renderer.create("rect", across
          ? { x: r.x, y: plot.y, width: r.width, height: Math.max(0, plot.height), fill: opts.color, class: "facet-canvas-band" }
          : { x: plot.x, y: r.y, width: Math.max(0, plot.width), height: r.height, fill: opts.color, class: "facet-canvas-band" }, bands);
      if (opts.headerColor) chart.renderer.create("rect", { ...r, fill: opts.headerColor, class: "facet-canvas-band facet-canvas-header-band" }, bands);
    });
  };
  band(canvas.banding?.columns, layout.headers.columns[0] ?? [], true);
  band(canvas.banding?.rows, layout.headers.rows[0] ?? [], false);

  for (const placed of layout.headers.columns[0] ?? []) {
    if (!colDim || placed.rect.height <= 0) break;
    const r = placed.rect;
    const bg = canvas.headers?.[colDim]?.background;
    if (bg) chart.renderer.create("rect", { ...r, fill: bg, class: "facet-header-background" }, g);
    const el = chart.renderer.text(headerText(colDim, placed.cell.value), r.x + r.width / 2, r.y + r.height / 2 + 4, {
      ...label, "text-anchor": "middle", ...headerStyle(colDim),
    }, g);
    mark(el, "header", colDim, String(placed.cell.value ?? ""));
  }
  for (const placed of layout.headers.rows[0] ?? []) {
    if (!rowDim || placed.rect.width <= 0) break;
    const r = placed.rect;
    const bg = canvas.headers?.[rowDim]?.background;
    if (bg) chart.renderer.create("rect", { ...r, fill: bg, class: "facet-header-background" }, g);
    const el = chart.renderer.text(headerText(rowDim, placed.cell.value), r.x + 4, r.y + r.height / 2 + 4, {
      ...label, "text-anchor": "start", ...headerStyle(rowDim),
    }, g);
    mark(el, "header", rowDim, String(placed.cell.value ?? ""));
  }
  // The fields' names, bold, above their values (which are regular):
  // the field heads its values, as in a table.
  if (nameRowH) {
    const y = outer.y + 12;
    const name = { ...label, "font-weight": "600", fill: THEME.axis.titleColor };
    if (colDim && canvas.fieldLabels?.columns?.enabled !== false)
      mark(chart.renderer.text(canvas.fieldLabels?.columns?.text ?? colDim, plot.x + plot.width / 2, y, { ...name, "text-anchor": "middle", ...sanitizeStyle(canvas.fieldLabels?.columns?.style) }, g), "fieldLabel", colDim);
    if (rowDim && canvas.fieldLabels?.rows?.enabled !== false)
      mark(chart.renderer.text(canvas.fieldLabels?.rows?.text ?? rowDim, area.x + 4, y, { ...name, "text-anchor": "start", ...sanitizeStyle(canvas.fieldLabels?.rows?.style) }, g), "fieldLabel", rowDim);
  }

  // Dividers: the outline of the panes and headers, and a line between
  // neighbouring pane columns / rows (in the middle of any gap).
  const line = (opts: LayoutDividerOptions | undefined, x1: number, y1: number, x2: number, y2: number) => {
    if (opts?.level === "none") return;
    chart.renderer.create("line", {
      x1, y1, x2, y2,
      stroke: opts?.color ?? THEME.axis.lineColor,
      "stroke-width": opts?.width ?? 1,
      "stroke-dasharray": opts?.dashStyle,
      class: "facet-trellis-divider",
    }, g);
  };
  const cols = layout.columns;
  const rows = layout.rows;
  const top = colDim ? (layout.headers.columns[0]?.[0]?.rect.y ?? plot.y) : plot.y;
  const left = rowDim ? (layout.headers.rows[0]?.[0]?.rect.x ?? plot.x) : plot.x;
  const right = plot.x + plot.width;
  const bottom = plot.y + plot.height;
  // Lines between columns run on down through the bottom axis's labels,
  // so each column's labels sit in their own column; a line closes the
  // right edge.
  const labelsBottom = Math.max(bottom, ...layout.axisBands.bottom.map((b) => b.y + b.height));
  const colDiv = canvas.dividers?.columns;
  const rowDiv = canvas.dividers?.rows;
  for (let i = 1; i < cols.length; i++) {
    const x = (cols[i - 1].x + cols[i - 1].width + cols[i].x) / 2;
    line(colDiv, x, top, x, labelsBottom);
  }
  for (let i = 1; i < rows.length; i++) {
    const y = (rows[i - 1].y + rows[i - 1].height + rows[i].y) / 2;
    line(rowDiv, left, y, right, y);
  }
  if (colDim) line(colDiv, left, plot.y, right, plot.y);
  if (rowDim) line(rowDiv, plot.x, top, plot.x, labelsBottom);
  if (colDim) line(colDiv, right, top, right, labelsBottom);
}
