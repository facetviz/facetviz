// Heatmap fixes from the app's heatmap chart review (BUG-1084, 1086, 1088, 1096).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 600, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const chart = (width = 600, height = 300) => ({ type: "heatmap", width, height, animation: false, reflow: false });
const cells = (el: HTMLElement) => [...el.querySelectorAll(".facet-heatmap rect.facet-point")];
const rowLabels = (el: HTMLElement) => [...el.querySelectorAll(".facet-heatmap text[text-anchor='end']")];

describe("heatmap review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("many columns or rows never give a cell a negative size, and row labels thin out (BUG-1086)", () => {
    const el = container(600, 300);
    const columns = Array.from({ length: 300 }, (_, i) => `c${i}`);
    const rows = Array.from({ length: 100 }, (_, i) => `r${i}`);
    const data = columns.slice(0, 20).flatMap((c, i) => rows.map((r, j) => ({ x: c, y: r, value: i + j, color: "#336699" })));
    new FacetViz(el, { chart: chart(600, 300), series: [{ type: "heatmap", data, columns, rows }] } as never);
    const sizes = cells(el).flatMap((r) => [Number(r.getAttribute("width")), Number(r.getAttribute("height"))]);
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0);
    expect(rowLabels(el).length).toBeLessThan(100);
  });

  it("a point's column and row place it, so two columns of one name keep their own cells (BUG-1096)", () => {
    const el = container();
    const data = [
      { x: "East", y: "A", value: 1, column: 0, row: 0, color: "#111111" },
      { x: "East", y: "A", value: 2, column: 1, row: 0, color: "#222222" },
    ];
    new FacetViz(el, { chart: chart(), series: [{ type: "heatmap", data, columns: ["East", "East"], rows: ["A"] }] } as never);
    const xs = cells(el).map((r) => Number(r.getAttribute("x")));
    expect(new Set(xs).size).toBe(2);
  });

  it("the series' opacity reaches the cells (BUG-1084)", () => {
    const el = container();
    new FacetViz(el, { chart: chart(), series: [{ type: "heatmap", opacity: 0.4, data: [{ x: "a", y: "r", value: 1, color: "#336699" }] }] } as never);
    expect(cells(el)[0].getAttribute("fill-opacity")).toBe("0.4");
  });

  it("a colour scale marks where zero falls (BUG-1088)", () => {
    const el = container();
    new FacetViz(el, {
      chart: chart(),
      legend: { enabled: true, colorScales: [{ label: "Profit", min: "-100", max: "5,000", colors: ["#d9483b", "#eceef1", "#1d4c93"], zero: 0.02, series: [0] }] },
      series: [{ type: "heatmap", showInLegend: false, data: [{ x: "a", y: "r", value: 1, color: "#336699" }] }],
    } as never);
    expect(el.querySelectorAll(".facet-legend-zero")).toHaveLength(1);
  });
});
