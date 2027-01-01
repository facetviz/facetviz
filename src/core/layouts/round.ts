/** Series with no axes (pies, gauges, treemaps), sharing one plot. */

import type { Rect } from "../axis.js";
import type { FacetViz } from "../chart.js";
import { LinearScale } from "../scale.js";
import { computeStacks } from "../stacking.js";
import type { BaseSeries } from "../../series/base.js";

export function renderPolarPanel(chart: FacetViz, plot: Rect, visible: BaseSeries[]): void {
  // Pie/radial: no shared scales; dummy scales satisfy the interface.
  const dummy = new LinearScale({ domain: [0, 1], range: [0, 1] });
  const inverted = chart.isInverted(visible);
  chart.gateDataLabels(plot, visible);
  computeStacks(visible);

  const stackedRadialBars = visible.filter(
    (item) => item.type === "radialbar" && !!item.options.stacking,
  );
  const radialCategories: Array<number | string> = [];
  const seenRadialCategories = new Set<string>();
  for (const item of stackedRadialBars) {
    for (const point of item.points) {
      const key = `${typeof point.x}:${String(point.x)}`;
      if (seenRadialCategories.has(key)) continue;
      seenRadialCategories.add(key);
      radialCategories.push(point.x);
    }
  }
  const radialValueMax =
    Math.max(
      0,
      ...stackedRadialBars.flatMap((item) =>
        item.points.map((point) => point.stackHigh ?? point.y ?? 0),
      ),
    ) || 1;
  const radialSeriesIndex = new Map(
    stackedRadialBars.map((item, index) => [item.index, index]),
  );

  for (const s of visible) {
    const ctx = chart.seriesContext(
      s,
      plot,
      dummy,
      dummy,
      { count: 1, index: new Map() },
      inverted,
      true,
    );
    if (s.type === "radialbar" && s.options.stacking) {
      ctx.radialCategories = radialCategories;
      ctx.radialValueMax = radialValueMax;
      ctx.radialSeriesIndex = radialSeriesIndex.get(s.index) ?? 0;
    }
    chart.renderSeries(s, ctx);
  }
}
