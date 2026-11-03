// Bullet fixes from the app's bullet chart review (BUG-1011, 1010, 1018, 1022, 1025).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 500, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const chart = { type: "bar", width: 500, height: 300, animation: false, reflow: false };
const categories = ["A", "B", "C"];
const bands = { type: "bar", name: "100% of Plan", data: [10, 20, 30], grouping: false, columnShare: 0.7, showInLegend: false, legendKey: "target", inert: true, color: "#ccc" };
const bar = { type: "bar", name: "Sales", data: [8, 25, 12], grouping: false, columnShare: 0.3 };
const tick = { type: "tick", name: "Plan", data: [10, 20, 30], grouping: false, columnShare: 0.7, lineWidth: 3, legendKey: "target" };
const ticks = (el: HTMLElement) => [...el.querySelectorAll(".facet-tick line.facet-point")];

describe("bullet review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a tick takes its opacity (BUG-1011)", () => {
    const el = container();
    new FacetViz(el, { chart, xAxis: { categories }, series: [{ ...tick, opacity: 0.3 }] } as never);
    expect(ticks(el)[0].getAttribute("stroke-opacity")).toBe("0.3");
  });

  it("a tick's labels sit past its end with labelAtEnd, by each point's settings (BUG-1010)", () => {
    const el = container();
    const dataLabels = { enabled: true, pointOf: (ctx: { index?: number }) => (ctx.index === 1 ? { enabled: false } : null) };
    new FacetViz(el, { chart, xAxis: { categories }, series: [bar, { ...tick, data: [11, 21, 31], labelAtEnd: true, dataLabels }] } as never);
    const texts = [...el.querySelectorAll("text")].filter((t) => ["11", "21", "31"].includes(t.textContent ?? ""));
    expect(texts.map((t) => t.textContent).sort()).toEqual(["11", "31"]);
    const line = ticks(el)[0];
    const top = Math.min(Number(line.getAttribute("y1")), Number(line.getAttribute("y2")));
    expect(line.getAttribute("x1")).toBe(line.getAttribute("x2"));
    expect(Number(texts.find((t) => t.textContent === "11")!.getAttribute("y"))).toBeLessThan(top);
  });

  it("widths are a share of the slot and a tick never outgrows it (BUG-1018)", () => {
    const el = container(500, 120);
    const many = Array.from({ length: 30 }, (_, i) => `R${i}`);
    new FacetViz(el, { chart: { ...chart, height: 120 }, xAxis: { categories: many }, series: [{ ...bar, data: many.map(() => 4) }, { ...tick, columnShare: undefined, columnWidth: 22, data: many.map(() => 5) }] } as never);
    const l = ticks(el)[0];
    const len = Math.abs(Number(l.getAttribute("y2")) - Number(l.getAttribute("y1")));
    expect(len).toBeGreaterThan(0);
    expect(len).toBeLessThan(10);
  });

  it("inert bands take no hover or focus, and hide with the target's legend item (BUG-1022, BUG-1025)", () => {
    const el = container();
    const c = new FacetViz(el, { chart, legend: { enabled: true }, xAxis: { categories }, series: [bands, bar, tick] } as never);
    const rects = [...el.querySelectorAll(".facet-series rect.facet-point")];
    const band = rects.find((r) => r.getAttribute("fill") === "#ccc")!;
    expect(band.getAttribute("aria-hidden")).toBe("true");
    expect(band.getAttribute("pointer-events")).toBe("none");
    const items = (c as unknown as { buildLegendItems(): { label: string; seriesIndexes?: number[] }[] }).buildLegendItems();
    expect(items.find((i) => i.label === "Plan")?.seriesIndexes).toEqual([2, 0]);
  });
});
