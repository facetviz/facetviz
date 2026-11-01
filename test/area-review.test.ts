// Area fixes from the app's 2026-11-01 area chart review (BUGS.md BUG-512–522).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const chart = { type: "area", width: 400, height: 300, animation: false, reflow: false };
const ys = (d: string) => [...d.matchAll(/[ML]\s*[-\d.]+[ ,]([-\d.]+)/g)].map((m) => Number(m[1]));

describe("area review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("area fills don't take the pointer, so markers of series behind stay reachable (BUG-512)", () => {
    const el = container();
    new FacetViz(el, {
      chart,
      plotOptions: { series: { stacking: "normal", marker: { enabled: true } } },
      series: [{ name: "A", data: [1, 2, 3] }, { name: "B", data: [2, 2, 2] }],
    } as never);
    const fills = [...el.querySelectorAll(".facet-area path")].filter((p) => p.getAttribute("fill") !== "none");
    expect(fills.length).toBe(2);
    for (const f of fills) expect(f.getAttribute("pointer-events")).toBe("none");
  });

  it("a negative series in a stack draws its edge at its bottom, not at zero (BUG-518)", () => {
    const el = container();
    new FacetViz(el, {
      chart,
      plotOptions: { series: { stacking: "normal" } },
      series: [{ name: "Up", data: [5, 6, 7] }, { name: "Down", data: [-2, -4, -6] }],
    } as never);
    const down = el.querySelector(".facet-area.Down")!;
    const edge = [...down.querySelectorAll("path")].find((p) => p.getAttribute("fill") === "none")!;
    const y = ys(edge.getAttribute("d")!);
    // Falling values: each point lower on screen than the one before.
    expect(y[1]).toBeGreaterThan(y[0]);
    expect(y[2]).toBeGreaterThan(y[1]);
  });

  it("a lone value between gaps gets a dot (BUG-521)", () => {
    const el = container();
    new FacetViz(el, { chart, series: [{ name: "A", data: [1, null, 3, null, 5, 6] }] } as never);
    expect(el.querySelectorAll(".facet-area-lone")).toHaveLength(2);
  });

  it("colours per point shade the fill and the edge (BUG-522)", () => {
    const el = container();
    new FacetViz(el, {
      chart,
      series: [{ name: "A", blendPointColors: true, data: [{ y: 1, color: "#ff0000" }, { y: 2, color: "#00ff00" }, { y: 3, color: "#0000ff" }] }],
    } as never);
    const fill = [...el.querySelectorAll(".facet-area path")].find((p) => (p.getAttribute("fill") ?? "").startsWith("url(#facet-area-blend"));
    expect(fill).toBeTruthy();
    expect(el.querySelectorAll("linearGradient stop").length).toBeGreaterThanOrEqual(3);
  });

  it("stackBySign: negative parts hang below zero instead of a running base (BUG-519)", () => {
    const el = container();
    const viz = new FacetViz(el, {
      chart,
      plotOptions: { series: { stacking: "normal" } },
      series: [{ name: "A", stackBySign: true, data: [0.8, 0.6] }, { name: "B", stackBySign: true, data: [-0.2, 0.4] }],
    } as never);
    const b = (viz as unknown as { series: Array<{ name: string; points: Array<{ stackLow?: number; stackHigh?: number }> }> }).series.find((s) => s.name === "B")!;
    expect(b.points[0].stackHigh).toBe(0);
    expect(b.points[0].stackLow).toBeCloseTo(-0.2);
  });
});

describe("combo review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a point with hover: false takes no events; bands never take the pointer (app BUG-554, BUG-555)", () => {
    const el = container();
    new FacetViz(el, {
      chart: { ...chart, type: "line" },
      series: [
        { name: "A", data: [1, 2, { y: 3, hover: false }] },
        { name: "Band", type: "arearange", tooltip: { enabled: false }, marker: { enabled: false }, data: [{ low: 0, high: 1 }, { low: 0, high: 2 }, { low: 0, high: 3 }] },
      ],
    } as never);
    const hits = el.querySelectorAll(".facet-line.A .facet-point-hit");
    expect(hits.length).toBe(2);
    const band = el.querySelector(".facet-series.Band path");
    expect(band?.getAttribute("pointer-events")).toBe("none");
    expect(el.querySelectorAll(".facet-series.Band .facet-point-hit").length).toBe(0);
  });
});
