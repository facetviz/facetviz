/** Radar: a spoke per category, a polygon per series. */

import type { BaseSeries } from "../../series/base.js";
import { drawDataLabel, labelString } from "../../series/data-label.js";
import { drawMarker } from "../../series/marker.js";
import { Rect } from "../axis.js";
import type { FacetViz } from "../chart.js";
import { alpha } from "../colors.js";
import { FONTS } from "../defaults.js";
import type { Point } from "../point.js";
import { THEME } from "../theme.js";
import { maxOf } from "../utils.js";

export function renderRadarPanel(chart: FacetViz, outer: Rect, visible: BaseSeries[]): void {
  if (!visible.length) return;
  const cats = chart.currentCategories(visible) ?? [];
  const n = cats.length;
  if (n < 3) return;
  const cx = outer.x + outer.width / 2;
  const cy = outer.y + outer.height / 2 + 4;
  const R = Math.min(outer.width, outer.height) / 2 - 34;
  chart.gateDataLabels(
    { x: cx - R, y: cy - R, width: 2 * R, height: 2 * R },
    visible,
  );
  // Not valueDomain(), which reads cartesian series only: radar ones aren't.
  const vMax = Math.max(0, maxOf(visible.map((s) => s.valueExtent()?.[1] ?? 0))) || 1;
  const angle = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pt = (i: number, v: number) => ({
    x: cx + (v / vMax) * R * Math.cos(angle(i)),
    y: cy + (v / vMax) * R * Math.sin(angle(i)),
  });
  const grid = chart.renderer.group(
    { class: "facet-axes" },
    chart.renderer.root,
  );

  // Concentric grid rings + spokes.
  for (let r = 1; r <= 4; r++) {
    const ring = cats
      .map((_, i) => {
        const p = pt(i, (vMax * r) / 4);
        return `${p.x},${p.y}`;
      })
      .join(" ");
    chart.renderer.create(
      "polygon",
      {
        points: ring,
        fill: "none",
        stroke: THEME.axis.gridLineColor,
        "stroke-width": 1,
      },
      grid,
    );
  }
  cats.forEach((cat, i) => {
    const edge = pt(i, vMax);
    chart.renderer.create(
      "line",
      {
        x1: cx,
        y1: cy,
        x2: edge.x,
        y2: edge.y,
        stroke: THEME.axis.gridLineColor,
      },
      grid,
    );
    const lp = pt(i, vMax * 1.12);
    chart.renderer.text(
      String(cat),
      lp.x,
      lp.y,
      {
        "text-anchor":
          Math.abs(lp.x - cx) < 4 ? "middle" : lp.x > cx ? "start" : "end",
        "dominant-baseline": "middle",
        ...FONTS.axisLabel,
      },
      grid,
    );
  });

  // One polygon per series.
  for (const s of visible) {
    const g = chart.renderer.group(
      { class: `facet-series facet-radar ${s.name}` },
      chart.renderer.root,
    );
    const pts = cats.map((cat, i) => {
      const p =
        s.points.find((pp) => String(pp.x) === String(cat)) ?? s.points[i];
      return pt(i, p?.y ?? 0);
    });
    const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");
    const fillOp = s.options.fillOpacity ?? (s.type === "area" ? 0.3 : 0.12);
    chart.renderer.create(
      "polygon",
      {
        points: poly,
        fill: alpha(s.color, fillOp),
        stroke: s.color,
        "stroke-width": s.options.lineWidth ?? s.options.size ?? 2,
      },
      g,
    );
    const marker = s.options.marker ?? {};
    const labelData: Array<{ pt: { x: number; y: number }; p: Point }> = [];
    pts.forEach((p, i) => {
      const point =
        s.points.find((pp) => String(pp.x) === String(cats[i])) ??
        s.points[i];
      if (!point) return;
      const radius = point.options.radius ?? marker.radius ?? 3.5;
      const el = marker.enabled === false
        ? chart.renderer.create(
            "circle",
            {
              cx: p.x,
              cy: p.y,
              r: Math.max(8, radius),
              fill: "transparent",
              "pointer-events": "all",
              class: "facet-point-hit",
            },
            g,
          )
        : drawMarker(chart.renderer, g, p.x, p.y, {
            symbol: marker.symbol ?? "circle",
            radius,
            fill: point.color ?? marker.fillColor ?? s.color,
            stroke: marker.lineColor ?? "#fff",
            strokeWidth: marker.lineWidth ?? 1,
            width: marker.width,
            height: marker.height,
          });
      chart.bindPoint(el, s, point, { events: true });
      labelData.push({ pt: p, p: point });
    });
    const dl = s.options.dataLabels;
    if (dl?.enabled) {
      const total = s.points.reduce((sum, point) => sum + (point.y ?? 0), 0);
      for (const { pt: labelPoint, p: point } of labelData) {
        const text = labelString(dl, {
          x: point.x,
          y: point.y,
          point: point.options,
          series: s.name,
          name: point.name ?? point.x,
          index: point.index,
          color: point.color ?? s.color,
          total,
          percentage: total ? ((point.y ?? 0) / total) * 100 : undefined,
        });
        drawDataLabel(
          chart.renderer,
          g,
          text,
          { x: labelPoint.x, y: labelPoint.y - 8 - (dl.distance ?? 0), anchor: "middle" },
          dl,
        );
      }
    }
  }
}
