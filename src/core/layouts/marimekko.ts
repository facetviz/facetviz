/** Marimekko: stacked columns as wide as their share. */

import type { BaseSeries } from "../../series/base.js";
import { drawDataLabel, labelString } from "../../series/data-label.js";
import { Rect } from "../axis.js";
import type { FacetViz } from "../chart.js";
import { paletteColor } from "../colors.js";
import { FONTS } from "../defaults.js";

export function renderMarimekkoPanel(chart: FacetViz, outer: Rect, visible: BaseSeries[]): void {
  if (!visible.length) return;
  const cats = chart.currentCategories(visible) ?? [];
  if (!cats.length) return;
  const bottomReserve = 22,
    plot: Rect = {
      x: outer.x + 8,
      y: outer.y + 6,
      width: outer.width - 16,
      height: outer.height - bottomReserve - 6,
    };
  chart.gateDataLabels(plot, visible);

  // Column total across series drives column width; grand total normalises x.
  const colTotal = cats.map((c) =>
    visible.reduce(
      (s, ser) =>
        s + (ser.points.find((p) => String(p.x) === String(c))?.y ?? 0),
      0,
    ),
  );
  const grand = colTotal.reduce((a, b) => a + b, 0) || 1;
  const gap = 2;
  let x = plot.x;
  cats.forEach((cat, ci) => {
    const w = (colTotal[ci] / grand) * (plot.width - gap * (cats.length - 1));
    let y = plot.y;
    visible.forEach((s, si) => {
      const p = s.points.find((pp) => String(pp.x) === String(cat));
      const val = p?.y ?? 0;
      const h = colTotal[ci] > 0 ? (val / colTotal[ci]) * plot.height : 0;
      const el = chart.renderer.create(
        "rect",
        {
          x,
          y,
          width: Math.max(1, w),
          height: Math.max(0, h),
          fill: p?.color ?? s.color ?? paletteColor(chart.colors, si),
          stroke: "#fff",
          "stroke-width": 1,
          class: "facet-point",
        },
        chart.renderer.group(
          { class: `facet-series facet-marimekko ${s.name}` },
          chart.renderer.root,
        ),
      );
      if (p) {
        chart.bindPoint(el, s, p, { events: true });
      }
      // Percentage label in roomy segments. Supplying dataLabels turns this
      // into the standard configurable label path; enabled:false hides it.
      const dl = s.options.dataLabels;
      if (h > 16 && w > 26 && val > 0 && dl?.enabled !== false) {
        const percentage = (val / colTotal[ci]) * 100;
        if (dl?.enabled) {
          drawDataLabel(
            chart.renderer,
            chart.renderer.root,
            labelString(dl, {
              x: cat,
              y: val,
              point: p?.options ?? {},
              series: s.name,
              name: p?.name ?? cat,
              index: p?.index,
              color: p?.color ?? s.color,
              total: colTotal[ci],
              percentage,
            }),
            { x: x + w / 2, y: y + h / 2 + 4, anchor: "middle" },
            { ...dl, color: dl.color ?? "#fff", fontWeight: dl.fontWeight ?? "600" },
          );
        } else {
          chart.renderer.text(
            `${Math.round(percentage)}%`,
            x + w / 2,
            y + h / 2,
            {
              "text-anchor": "middle",
              "dominant-baseline": "middle",
              ...FONTS.dataLabel,
              fill: "#fff",
              "font-weight": "600",
            },
            chart.renderer.root,
          );
        }
      }
      y += h;
    });
    // Category label + width readout.
    chart.renderer.text(
      String(cat),
      x + w / 2,
      plot.y + plot.height + 14,
      { "text-anchor": "middle", ...FONTS.axisLabel },
      chart.renderer.root,
    );
    x += w + gap;
  });
}
