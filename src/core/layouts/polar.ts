/** Polar layouts: round series in one plot, and cartesian series round a circle. */

import { svgId } from "../renderer.js";
import { BaseSeries } from "../../series/base.js";
import { renderAnnotations } from "../annotations.js";
import { Rect, minorGridPositions } from "../axis.js";
import { axisAt } from "../chart-options.js";
import { positiveLog, reachesZero } from "../chart-scales.js";
import type { FacetViz } from "../chart.js";
import { FONTS } from "../defaults.js";
import type { AxisOptions, ChartType } from "../options.js";
import { CategoryScale, LinearScale, Scale } from "../scale.js";
import { computeStacks } from "../stacking.js";
import { THEME } from "../theme.js";
import { formatString, sanitizeStyle } from "../utils.js";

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

/**
 * Project ordinary category/value series into a shared polar coordinate
 * system. Supported renderers opt into polar geometry through their normal
 * SeriesRenderContext, so tooltip, events, labels, stacking, and legends keep
 * the same behavior as their Cartesian equivalents.
 */
export function renderCartesianPolarPanel(chart: FacetViz, plot: Rect, visible: BaseSeries[]): void {
  const supported = new Set<ChartType>([
    "line",
    "spline",
    "step",
    "area",
    "areaspline",
    "scatter",
    "jitter",
    "column",
    "dumbbell",
  ]);
  const series = visible.filter((item) => supported.has(item.type));
  if (!series.length) return;
  const inverted = chart.options.chart?.inverted === true;
  chart.gateDataLabels(plot, series);
  computeStacks(series);

  const xOptions = axisAt(chart.options.xAxis, 0);
  const yOptions = axisAt(chart.options.yAxis, 0);
  const labelStyle = {
    ...FONTS.axisLabel,
    ...sanitizeStyle(xOptions.labels?.style),
  };
  // Each axis's own label color, else the theme's.
  const categoryLabelFill = labelStyle.fill ?? THEME.axis.labelColor;
  const valueLabelFill =
    sanitizeStyle(yOptions.labels?.style).fill ?? THEME.axis.labelColor;
  const spokeMaxWidth = xOptions.labels?.maxWidth;
  // Room for the category names round the circle: their full width at the
  // sides, a line at the top and bottom, measured on the names as written
  // (app BUG-588); it was half the widest raw value on every side.
  const nameOf = xOptions.categories;
  const widest = xOptions.labels?.enabled === false
    ? 0
    : Math.max(
        0,
        ...series.flatMap((item) =>
          item.points.map((point) =>
            Math.min(
              chart.renderer.measureText(String(typeof point.x === "number" && nameOf?.[point.x] != null ? nameOf[point.x] : point.x), labelStyle).width,
              spokeMaxWidth ?? Infinity,
            ),
          ),
        ),
      );
  const sidePadding = xOptions.labels?.enabled === false ? 12 : Math.min(Math.max(24, widest + 10), plot.width * 0.3);
  const endPadding = xOptions.labels?.enabled === false ? 12 : 24;
  const circularTitlePadding =
    inverted &&
    yOptions.title?.text &&
    yOptions.title.enabled !== false
      ? 16
      : 0;
  const radius = Math.max(
    1,
    Math.min(plot.width / 2 - sidePadding, plot.height / 2 - endPadding) - circularTitlePadding,
  );
  const innerRadius = resolvePolarInnerRadius(chart, radius);
  const polarPlot: Rect = {
    x: plot.x + plot.width / 2 - radius,
    y: plot.y + plot.height / 2 - radius,
    width: radius * 2,
    height: radius * 2,
  };
  const center = {
    x: polarPlot.x + polarPlot.width / 2,
    y: polarPlot.y + polarPlot.height / 2,
  };

  const categories = chart.currentCategories(series);
  const categoryOffset = categories?.length ? Math.PI / categories.length : 0;
  const xScale: Scale = categories
    ? new CategoryScale({
        categories,
        range: inverted
          ? [innerRadius, radius]
          : [
              -Math.PI / 2 - categoryOffset,
              Math.PI * 1.5 - categoryOffset,
            ],
        padding: 0.12,
        reversed: xOptions.reversed,
      })
    : chart.valueScale(
        xOptions,
        chart.xNumericDomain(series),
        inverted
          ? [innerRadius, radius]
          : [-Math.PI / 2, Math.PI * 1.5],
        false,
      );

  const onSecondary = (item: BaseSeries) => (item.options.yAxis ?? 0) === 1;
  const primary = series.filter((item) => !onSecondary(item));
  const secondary = series.filter(onSecondary);
  const polarValueScale = (items: BaseSeries[], options: AxisOptions) => {
    const domainSeries = items.length ? items : series;
    let domain = chart.valueDomain(domainSeries, options);
    const preserveZeroMin = chart.hasNonNegativeZeroBasedSeries(
      domainSeries,
      domain[0],
    );
    if (
      reachesZero(options, domainSeries.some((item) =>
        ["column", "area", "areaspline"].includes(item.type),
      )) &&
      !positiveLog(options)
    )
      domain = [Math.min(0, domain[0]), Math.max(0, domain[1])];
    return chart.valueScale(
      options,
      domain,
      inverted
        ? [-Math.PI / 2, Math.PI * 1.5]
        : [innerRadius, radius],
      true,
      preserveZeroMin,
    );
  };
  // Square-root radius: the linear scale's share of the way out, rooted,
  // so a wedge's area grows with its value.
  const byArea = (s: Scale): Scale => {
    if (chart.options.chart?.polarRadius !== "sqrt" || inverted) return s;
    const [r0, r1] = s.range();
    const span = r1 - r0 || 1;
    return {
      ...s,
      ticks: () => s.ticks(),
      tickLabel: (v) => s.tickLabel(v),
      bandwidth: () => s.bandwidth(),
      range: () => s.range(),
      // A ring sector's area goes with r² − r0²: from a hole's edge too,
      // the area grows with the value (app BUG-577).
      scale: (v) => Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * Math.max(0, (s.scale(v) - r0) / span)),
      invert: s.invert ? (px) => s.invert!(r0 + span * ((px * px - r0 * r0) / (r1 * r1 - r0 * r0 || 1))) : undefined,
    };
  };
  const yScale = byArea(polarValueScale(primary, yOptions));
  const yScale2 = secondary.length
    ? byArea(polarValueScale(secondary, axisAt(chart.options.yAxis, 1)))
    : undefined;

  const project = (angle: number, radial: number) => ({
    x: center.x + Math.cos(angle) * radial,
    y: center.y + Math.sin(angle) * radial,
  });
  const xTicks = xScale.ticks();
  const yTicks = yScale.ticks();
  // An axis's own label formatter or format, as on a flat chart.
  const tickText = (scale: Scale, options: AxisOptions, tick: number | string) => {
    if (options.labels?.formatter) return String(options.labels.formatter(tick));
    const base = scale.tickLabel(tick);
    return options.labels?.format
      ? formatString(options.labels.format, { value: typeof tick === "number" ? tick : base })
      : base;
  };
  // A category label no wider than `max` px, cut with "…".
  const cutTo = (text: string, max: number): string => {
    const width = (t: string) => chart.renderer.measureText(t, labelStyle).width;
    if (width(text) <= max) return text;
    let cut = text;
    while (cut.length > 1 && width(`${cut}…`) > max) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}…`;
  };
  // A category label no wider than labels.maxWidth.
  const spokeText = (tick: number | string): string => {
    const text = tickText(xScale, xOptions, tick);
    return spokeMaxWidth ? cutTo(text, spokeMaxWidth) : text;
  };
  // A radar's web: each value ring straight from spoke to spoke.
  const webAngles =
    !inverted &&
    chart.options.chart?.polarGridShape === "polygon" &&
    (categories?.length ?? 0) >= 3
      ? xTicks.map((tick) => xScale.scale(tick))
      : null;
  const ringShape = (radial: number) =>
    webAngles
      ? {
          points: webAngles
            .map((angle) => {
              const corner = project(angle, radial);
              return `${corner.x},${corner.y}`;
            })
            .join(" "),
        }
      : { cx: center.x, cy: center.y, r: radial };
  const annotationProject = inverted
    ? (radial: number, angle: number) => project(angle, radial)
    : project;
  const holeColor =
    chart.options.chart?.polarInnerBackgroundColor ??
    chart.options.chart?.backgroundColor ??
    chart.theme.backgroundColor;
  const drawInvertedRadialLabels = (parent: SVGElement) => {
    if (
      !inverted ||
      xOptions.enabled === false ||
      xOptions.labels?.enabled === false
    )
      return;
    for (const tick of xTicks) {
      const radial = xScale.scale(tick);
      if (radial < 0 || radial > radius + 0.5) continue;
      const label = project(-Math.PI / 2, radial);
      chart.renderer.text(
        spokeText(tick),
        label.x + (xOptions.labels?.offset ?? 6),
        label.y + 4,
        {
          ...labelStyle,
          fill: categoryLabelFill,
          stroke: holeColor,
          "stroke-width": 3,
          "stroke-linejoin": "round",
          "paint-order": "stroke",
          "text-anchor": "start",
          class:
            "facet-polar-category-label facet-polar-radial-x-label",
        },
        parent,
      );
    }
  };
  const drawCategoryLabels = (parent: SVGElement) => {
    if (
      xOptions.enabled === false ||
      xOptions.labels?.enabled === false
    )
      return;
    const curved =
      xOptions.labels?.position === "inner" &&
      innerRadius > 0 &&
      !!categories?.length;
    if (curved) {
      const definitions = chart.renderer.create("defs", {}, parent);
      const textRadius = Math.max(
        10,
        innerRadius - (xOptions.labels?.offset ?? 7),
      );
      const arcSpan = Math.min(
        Math.PI * 0.9,
        ((Math.PI * 2) / categories!.length) * 0.94,
      );
      for (const tick of xTicks) {
        // Each name fits its stretch of the hole's edge, else is cut short;
        // one with no room for a letter is left out.
        const fitted = cutTo(spokeText(tick), arcSpan * textRadius);
        if (fitted.length < 2 && fitted.endsWith("…")) continue;
        const angle = xScale.scale(tick);
        const flipped = Math.sin(angle) > 0.05;
        const start = flipped ? angle + arcSpan / 2 : angle - arcSpan / 2;
        const end = flipped ? angle - arcSpan / 2 : angle + arcSpan / 2;
        const from = project(start, textRadius);
        const to = project(end, textRadius);
        const pathId = `${svgId("facet-polar-label-path")}`;
        chart.renderer.create(
          "path",
          {
            id: pathId,
            d: `M ${from.x} ${from.y} A ${textRadius} ${textRadius} 0 0 ${flipped ? 0 : 1} ${to.x} ${to.y}`,
            fill: "none",
            stroke: "none",
          },
          definitions,
        );
        const text = chart.renderer.create(
          "text",
          {
            ...labelStyle,
            fill: categoryLabelFill,
            class:
              "facet-polar-category-label facet-polar-curved-label",
          },
          parent,
        );
        const textPath = chart.renderer.create(
          "textPath",
          {
            href: `#${pathId}`,
            startOffset: "50%",
            "text-anchor": "middle",
          },
          text,
        );
        textPath.textContent = fitted;
      }
      return;
    }
    const labelRadius = radius + (xOptions.labels?.offset ?? 10);
    // Names that would overprint the one before are left out, the first
    // always kept (app BUG-592); each is the x axis's part, its category
    // its path, so it takes clicks and menus (app BUG-589).
    const kept: { x: number; y: number; w: number }[] = [];
    for (const tick of xTicks) {
      const angle = xScale.scale(tick);
      const label = project(angle, labelRadius);
      const cosine = Math.cos(angle);
      const text = spokeText(tick);
      const w = chart.renderer.measureText(text, labelStyle).width;
      const cx = cosine < -0.15 ? label.x - w / 2 : cosine > 0.15 ? label.x + w / 2 : label.x;
      if (kept.some((k) => Math.abs(k.y - label.y) < 13 && Math.abs(k.x - cx) < (k.w + w) / 2 + 4)) continue;
      kept.push({ x: cx, y: label.y, w });
      const el = chart.renderer.text(
        text,
        label.x,
        label.y,
        {
          ...labelStyle,
          fill: categoryLabelFill,
          "text-anchor":
            cosine < -0.15 ? "end" : cosine > 0.15 ? "start" : "middle",
          "dominant-baseline": "middle",
          class: "facet-polar-category-label facet-axis-label",
        },
        parent,
      );
      const category = typeof tick === "number" ? (categories?.[tick] ?? tick) : tick;
      el.setAttribute("data-fv-kind", "axis");
      el.setAttribute("data-fv-id", "xAxis[0]");
      if (category != null) el.setAttribute("data-fv-path", String(category));
    }
  };
  // The rings' values, moved above the marks once they're drawn.
  let valueLabels: SVGElement | null = null;
  const axes = chart.renderer.group(
    { class: "facet-polar-axes" },
    chart.renderer.root,
  );
  if (innerRadius > 0) {
    chart.renderer.create(
      "circle",
      {
        cx: center.x,
        cy: center.y,
        r: innerRadius,
        fill: holeColor,
        stroke: "none",
        class: "facet-polar-hole",
      },
      axes,
    );
  }
  const gridColor = yOptions.gridLineColor ?? THEME.axis.gridLineColor;
  const drawMinorRings = (
    scale: Scale,
    options: AxisOptions,
    className: string,
  ) => {
    if (
      options.minorTickInterval === undefined ||
      (options.minorGridLineWidth ?? 1) <= 0
    )
      return;
    for (const radial of minorGridPositions(scale, options.minorTickInterval)) {
      if (radial < 0 || radial > radius + 0.5) continue;
      // Value rings follow the web; an inverted chart's x rings are round.
      const web = scale === yScale && !!webAngles;
      chart.renderer.create(
        web ? "polygon" : "circle",
        {
          ...(web ? ringShape(radial) : { cx: center.x, cy: center.y, r: radial }),
          fill: "none",
          stroke:
            options.minorGridLineColor ??
            options.gridLineColor ??
            THEME.axis.gridLineColor,
          "stroke-width": options.minorGridLineWidth ?? 1,
          "stroke-dasharray": options.minorGridLineDashStyle ?? "2 2",
          class: `facet-minor-gridline ${className}`,
        },
        axes,
      );
    }
  };
  const drawMinorSpokes = (
    scale: Scale,
    options: AxisOptions,
    className: string,
  ) => {
    if (
      options.minorTickInterval === undefined ||
      (options.minorGridLineWidth ?? 1) <= 0
    )
      return;
    for (const angle of minorGridPositions(scale, options.minorTickInterval)) {
      const innerEdge = project(angle, innerRadius);
      const edge = project(angle, radius);
      chart.renderer.create(
        "line",
        {
          x1: innerEdge.x,
          y1: innerEdge.y,
          x2: edge.x,
          y2: edge.y,
          stroke:
            options.minorGridLineColor ??
            options.gridLineColor ??
            THEME.axis.gridLineColor,
          "stroke-width": options.minorGridLineWidth ?? 1,
          "stroke-dasharray": options.minorGridLineDashStyle ?? "2 2",
          class: `facet-minor-gridline ${className}`,
        },
        axes,
      );
    }
  };
  if (inverted) {
    if (xOptions.enabled !== false) {
      const axisStart = project(-Math.PI / 2, innerRadius);
      const axisEnd = project(-Math.PI / 2, radius);
      chart.renderer.create(
        "line",
        {
          x1: axisStart.x,
          y1: axisStart.y,
          x2: axisEnd.x,
          y2: axisEnd.y,
          stroke: xOptions.lineColor ?? THEME.axis.lineColor,
          "stroke-width": xOptions.lineWidth ?? 1,
          class: "facet-polar-radial-x-axis",
        },
        axes,
      );
      drawMinorRings(xScale, xOptions, "facet-polar-minor-x-ring");
      for (const tick of xTicks) {
        const radial = xScale.scale(tick);
        if (radial < 0 || radial > radius + 0.5) continue;
        chart.renderer.create(
          "circle",
          {
            cx: center.x,
            cy: center.y,
            r: radial,
            fill: "none",
            stroke:
              xOptions.gridLineColor ?? THEME.axis.gridLineColor,
            "stroke-width": xOptions.gridLineWidth ?? 1,
            "stroke-dasharray": xOptions.gridLineDashStyle,
            class: "facet-gridline facet-polar-ring facet-polar-x-ring",
          },
          axes,
        );
      }
    }
    if (yOptions.enabled !== false) {
      chart.renderer.create(
        "circle",
        {
          cx: center.x,
          cy: center.y,
          r: radius,
          fill: "none",
          stroke: yOptions.lineColor ?? THEME.axis.lineColor,
          "stroke-width": yOptions.lineWidth ?? 1,
          class: "facet-polar-y-axis-circle",
        },
        axes,
      );
      drawMinorSpokes(
        yScale,
        yOptions,
        "facet-polar-minor-angular-y-spoke",
      );
      const seenAngles = new Set<number>();
      for (const tick of yTicks) {
        const angle = yScale.scale(tick);
        const normalized =
          Math.round(
            ((((angle + Math.PI / 2) % (Math.PI * 2)) +
              Math.PI * 2) %
              (Math.PI * 2)) *
              1e6,
          ) / 1e6;
        if (seenAngles.has(normalized)) continue;
        seenAngles.add(normalized);
        const innerEdge = project(angle, innerRadius);
        const edge = project(angle, radius);
        chart.renderer.create(
          "line",
          {
            x1: innerEdge.x,
            y1: innerEdge.y,
            x2: edge.x,
            y2: edge.y,
            stroke: gridColor,
            "stroke-width": yOptions.gridLineWidth ?? 1,
            "stroke-dasharray": yOptions.gridLineDashStyle,
            class:
              "facet-gridline facet-polar-spoke facet-polar-angular-y-spoke",
          },
          axes,
        );
        if (yOptions.labels?.enabled !== false) {
          const label = project(
            angle,
            radius + (yOptions.labels?.offset ?? 10),
          );
          const cosine = Math.cos(angle);
          chart.renderer.text(
            tickText(yScale, yOptions, tick),
            label.x,
            label.y,
            {
              ...FONTS.axisLabel,
              ...sanitizeStyle(yOptions.labels?.style),
              fill: valueLabelFill,
              "text-anchor":
                cosine < -0.15
                  ? "end"
                  : cosine > 0.15
                    ? "start"
                    : "middle",
              "dominant-baseline": "middle",
              class: "facet-polar-value-label facet-polar-angular-y-label",
            },
            axes,
          );
        }
      }
    }
  } else {
    if (yOptions.enabled !== false) {
      drawMinorRings(yScale, yOptions, "facet-polar-minor-ring");
      // Rings with no width aren't drawn; their values still are.
      const rings = (yOptions.gridLineWidth ?? 1) > 0;
      valueLabels = chart.renderer.group(
        { class: "facet-polar-value-labels" },
        axes,
      );
      // Ring values a line apart at least: under a square-root radius the
      // outer rings bunch up; the innermost (0 at the centre, or the
      // hole's edge) isn't written over the marks (app BUG-586).
      // Chosen outermost first, so the largest value is always written;
      // drawn innermost first, as before.
      const innerEdge = Math.min(...yScale.range());
      const written = new Set<number | string>();
      let lastLabel = Infinity;
      for (const tick of [...yTicks].reverse()) {
        const radial = yScale.scale(tick);
        if (radial < 0 || radial > radius + 0.5 || radial - innerEdge <= 2 || lastLabel - radial < 13) continue;
        written.add(tick);
        lastLabel = radial;
      }
      for (const tick of yTicks) {
        const radial = yScale.scale(tick);
        if (radial < 0 || radial > radius + 0.5) continue;
        const writeIt = written.has(tick);
        if (rings) chart.renderer.create(
          webAngles ? "polygon" : "circle",
          {
            ...ringShape(radial),
            fill: "none",
            stroke: gridColor,
            "stroke-width": yOptions.gridLineWidth ?? 1,
            "stroke-dasharray": yOptions.gridLineDashStyle,
            class: "facet-gridline facet-polar-ring",
            "data-fv-kind": "grid",
            "data-fv-id": "yAxis[0]",
          },
          axes,
        );
        if (yOptions.labels?.enabled !== false && writeIt) {
          // Just inside its ring, so the outer value never meets the
          // category label above the top spoke; a halo keeps it clear of
          // the grid lines.
          chart.renderer.text(
            tickText(yScale, yOptions, tick),
            center.x + 4,
            center.y - radial + 3,
            {
              ...FONTS.axisLabel,
              ...sanitizeStyle(yOptions.labels?.style),
              fill: valueLabelFill,
              stroke: holeColor,
              "stroke-width": 3,
              "stroke-linejoin": "round",
              "paint-order": "stroke",
              "dominant-baseline": "hanging",
              class: "facet-polar-value-label",
              "data-fv-kind": "axis",
              "data-fv-id": "yAxis[0]",
            },
            valueLabels,
          );
        }
      }
    }
    if (xOptions.enabled !== false) {
      const sectorMode =
        chart.options.chart?.polarGridLineMode === "sector" &&
        !!categories?.length;
      const gridAngles = sectorMode
        ? categories!.map(
            (_, index) =>
              -Math.PI / 2 -
              categoryOffset +
              (index * Math.PI * 2) / categories!.length,
          )
        : xTicks.map((tick) => xScale.scale(tick));
      if (!categories?.length)
        drawMinorSpokes(xScale, xOptions, "facet-polar-minor-spoke");
      // Spokes with no width aren't drawn; their names still are.
      for (const angle of (xOptions.gridLineWidth ?? 1) > 0 ? gridAngles : []) {
        const innerEdge = project(angle, innerRadius);
        const edge = project(angle, radius);
        chart.renderer.create(
          "line",
          {
            x1: innerEdge.x,
            y1: innerEdge.y,
            x2: edge.x,
            y2: edge.y,
            stroke:
              xOptions.gridLineColor ?? THEME.axis.gridLineColor,
            "stroke-width": xOptions.gridLineWidth ?? 1,
            "stroke-dasharray": xOptions.gridLineDashStyle,
            class: sectorMode
              ? "facet-gridline facet-polar-sector-line"
              : "facet-gridline facet-polar-spoke",
          },
          axes,
        );
      }
      drawCategoryLabels(axes);
    }
  }
  if (xOptions.title?.text && xOptions.title.enabled !== false) {
    const centered = !inverted && xOptions.title.position === "center";
    const align = xOptions.title.align ?? "center";
    const along = align === "start" ? 0.2 : align === "end" ? 0.8 : 0.5;
    const titleX = inverted
      ? plot.x +
        (xOptions.title.margin ?? 8) +
        (xOptions.title.offset ?? 0) +
        6
      : center.x;
    const titleY = inverted
      ? plot.y + plot.height * along
      : centered
        ? center.y
        : plot.y + plot.height - (xOptions.title.offset ?? 0);
    chart.renderer.text(
      xOptions.title.text,
      titleX,
      titleY,
      {
        ...FONTS.axisTitle,
        ...sanitizeStyle(xOptions.title.style),
        "text-anchor":
          inverted && align !== "center"
            ? align === "start"
              ? "start"
              : "end"
            : "middle",
        "dominant-baseline": centered ? "middle" : undefined,
        transform: inverted
          ? `rotate(-90 ${titleX} ${titleY})`
          : undefined,
        class: "facet-polar-axis-title facet-polar-x-title",
      },
      axes,
    );
  }
  if (yOptions.title?.text && yOptions.title.enabled !== false)
    {
      const align = yOptions.title.align ?? "center";
      const along = align === "start" ? 0.2 : align === "end" ? 0.8 : 0.5;
      const x = inverted
        ? plot.x + plot.width * along
        : plot.x +
          (yOptions.title.margin ?? 8) +
          (yOptions.title.offset ?? 0) +
          6;
      const y = inverted
        ? center.y + radius + 12 - (yOptions.title.offset ?? 0)
        : plot.y + plot.height * along;
      chart.renderer.text(
        yOptions.title.text,
        x,
        y,
        {
          ...FONTS.axisTitle,
          ...sanitizeStyle(yOptions.title.style),
          "text-anchor":
            align === "start" ? "start" : align === "end" ? "end" : "middle",
          transform: inverted ? undefined : `rotate(-90 ${x} ${y})`,
          class: "facet-polar-axis-title facet-polar-y-title",
        },
        axes,
      );
    }

  renderAnnotations({
    renderer: chart.renderer,
    plot: polarPlot,
    annotations: chart.options.annotations ?? [],
    xScale,
    yScale,
    yScale2,
    layer: "below",
    project: annotationProject,
  });
  const group = chart.groupInfo(series);
  for (const item of series) {
    item.render(
      chart.seriesContext(
        item,
        polarPlot,
        xScale,
        yScale2 && onSecondary(item) ? yScale2 : yScale,
        group,
        inverted,
        true,
      ),
    );
  }
  if (valueLabels) chart.renderer.add(valueLabels);
  if (inverted) {
    const labelOverlay = chart.renderer.group(
      { class: "facet-polar-axis-label-overlay" },
      chart.renderer.root,
    );
    drawInvertedRadialLabels(labelOverlay);
  }
  renderAnnotations({
    renderer: chart.renderer,
    plot: polarPlot,
    annotations: chart.options.annotations ?? [],
    xScale,
    yScale,
    yScale2,
    layer: "above",
    project: annotationProject,
  });
}

function resolvePolarInnerRadius(chart: FacetViz, outerRadius: number): number {
  const value = chart.options.chart?.polarInnerSize;
  if (value === undefined) return 0;
  const pixels =
    typeof value === "string"
      ? outerRadius * (parseFloat(value) / 100)
      : value;
  return Math.max(0, Math.min(outerRadius * 0.95, pixels));
}
