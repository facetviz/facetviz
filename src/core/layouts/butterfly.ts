/** Butterfly: two sides either side of a shared category axis. */

import { BaseSeries } from "../../series/base.js";
import { drawDataLabel, labelString } from "../../series/data-label.js";
import { Axis, Rect } from "../axis.js";
import { firstAxis } from "../chart-options.js";
import type { FacetViz } from "../chart.js";
import { FONTS, LAYOUT } from "../defaults.js";
import { CategoryScale, LinearScale, Scale } from "../scale.js";
import { sanitizeStyle } from "../utils.js";
import { axisLabelOffset } from "./shared.js";

/**
 * Two series drawn back-to-back around a central category axis: the first
 * grows leftward, the second rightward, sharing one value scale so the halves
 * are directly comparable (population pyramids, before/after tornadoes).
 */
export function renderButterflyPanel(chart: FacetViz, outer: Rect, visible: BaseSeries[]): void {
  const pair = visible.slice(0, 2);
  if (pair.length < 2) {
    // fall back to a single centred column chart
    chart.renderPanel({ rect: outer, series: chart.series });
    return;
  }
  const [leftS, rightS] = pair;
  const categories = chart.currentCategories(pair) ?? [];
  const yOpts = firstAxis(chart.options.yAxis) ?? {};

  // Shared value maximum across both series → symmetric halves.
  let maxVal = 0;
  for (const s of pair)
    for (const p of s.points) maxVal = Math.max(maxVal, p.y ?? 0);
  maxVal = yOpts.max ?? (maxVal || 1);

  // Reserve: bottom for the two value axes with the side's name below its
  // tick labels, a central gutter for category names.
  const namePx = parseFloat(FONTS.axisTitle["font-size"] ?? "12") || 12;
  const labelPx = parseFloat({ ...FONTS.axisLabel, ...sanitizeStyle(yOpts.labels?.style) }["font-size"] ?? "11") || 11;
  const bottomReserve =
    Math.max(LAYOUT.defaultBottomAxisHeight, LAYOUT.tickLength + labelPx + namePx + 14) +
    axisLabelOffset(yOpts);
  const gutter = 84;
  const plot: Rect = {
    x: outer.x,
    y: outer.y + 6,
    width: outer.width,
    height: outer.height - bottomReserve - 6,
  };
  const halfW = (plot.width - gutter) / 2;
  // Each series gets one half of the plot.
  chart.gateDataLabels({ ...plot, width: halfW }, pair);
  const leftZeroX = plot.x + halfW; // value 0 for the left series (inner edge)
  const rightZeroX = plot.x + halfW + gutter; // value 0 for the right series
  const centerX = (leftZeroX + rightZeroX) / 2;

  const catScale = new CategoryScale({
    categories,
    range: [plot.y, plot.y + plot.height],
  });
  // Value scales: 0 at the inner edge, maxVal at the outer edge of each half.
  const leftVal = new LinearScale({
    domain: [0, maxVal],
    range: [leftZeroX, plot.x],
  });
  const rightVal = new LinearScale({
    domain: [0, maxVal],
    range: [rightZeroX, plot.x + plot.width],
  });

  const axisLayer = chart.renderer.group(
    { class: "facet-axes" },
    chart.renderer.root,
  );
  // Two mirrored value axes along the bottom.
  const leftAxis = new Axis({
    renderer: chart.renderer,
    scale: leftVal,
    position: "bottom",
    spacingScale: chart.chromeSpacingScale("bottom"),
    grid: false,
    plot: { x: plot.x, y: plot.y, width: halfW, height: plot.height },
    options: { ...yOpts, title: undefined },
    id: "yAxis[0]",
    instance: "left",
  });
  leftAxis.render(axisLayer);
  const rightAxis = new Axis({
    renderer: chart.renderer,
    scale: rightVal,
    position: "bottom",
    spacingScale: chart.chromeSpacingScale("bottom"),
    grid: false,
    plot: { x: rightZeroX, y: plot.y, width: halfW, height: plot.height },
    options: { ...yOpts, title: undefined },
    id: "yAxis[0]",
    instance: "right",
  });
  rightAxis.render(axisLayer);
  chart.drawPlotArea(axisLayer, plot);

  // Category names down the central gutter.
  const band = catScale.bandwidth();
  for (const cat of categories) {
    const cy = catScale.scale(cat) + 4;
    chart.renderer.text(
      cat,
      centerX,
      cy,
      { "text-anchor": "middle", ...FONTS.axisLabel },
      axisLayer,
    );
  }

  // Series titles above each half.
  chart.renderer.text(
    leftS.name,
    plot.x + halfW / 2,
    outer.y + outer.height - 4,
    { "text-anchor": "middle", ...FONTS.axisTitle },
    axisLayer,
  );
  chart.renderer.text(
    rightS.name,
    rightZeroX + halfW / 2,
    outer.y + outer.height - 4,
    { "text-anchor": "middle", ...FONTS.axisTitle },
    axisLayer,
  );

  drawButterflySide(chart, leftS, catScale, leftVal, leftZeroX, band, "left");
  drawButterflySide(chart, 
    rightS,
    catScale,
    rightVal,
    rightZeroX,
    band,
    "right",
  );

  // Plot lines flagged `zIndex: 'above'` paint on top of the series.
  const aboveLayer = chart.renderer.group(
    { class: "facet-axes-above" },
    chart.renderer.root,
  );
  leftAxis.renderAbove(aboveLayer);
  rightAxis.renderAbove(aboveLayer);
}

function drawButterflySide(chart: FacetViz, 
  s: BaseSeries,
  catScale: CategoryScale,
  valScale: Scale,
  zeroX: number,
  band: number,
  side: "left" | "right",
): void {
  const g = chart.renderer.group(
    { class: `facet-series facet-butterfly ${s.name}` },
    chart.renderer.root,
  );
  const barH = band * 0.8;
  for (const p of s.points) {
    if (p.y === undefined) continue;
    const vx = valScale.scale(p.y);
    const rect = {
      x: Math.min(zeroX, vx),
      y: catScale.scale(p.x) - barH / 2,
      width: Math.max(1, Math.abs(vx - zeroX)),
      height: barH,
    };
    const el = chart.renderer.create(
      "rect",
      { ...rect, fill: p.color ?? s.color, class: "facet-point" },
      g,
    );
    chart.bindPoint(el, s, p, { events: true });

    const dl = s.options.dataLabels;
    if (dl?.enabled) {
      const text = labelString(dl, {
        x: p.x,
        y: p.y,
        point: p.options,
        series: s.name,
      });
      const outside = (dl.position ?? "outside") !== "inside";
      const lx =
        side === "left"
          ? outside
            ? rect.x - 4
            : rect.x + 4
          : outside
            ? rect.x + rect.width + 4
            : rect.x + rect.width - 4;
      drawDataLabel(
        chart.renderer,
        g,
        text,
        {
          x: lx,
          y: rect.y + barH / 2 + 4,
          anchor:
            side === "left"
              ? outside
                ? "end"
                : "start"
              : outside
                ? "start"
                : "end",
        },
        dl,
      );
    }
  }
}
