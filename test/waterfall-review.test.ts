// Waterfall fixes from the app's waterfall chart review (BUG-749, 762, 763, 765).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";
import { labelShown } from "../src/core/axis.js";

function container(width = 500, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const chart = { type: "waterfall", width: 500, height: 300, animation: false, reflow: false };
const bars = (el: HTMLElement) => [...el.querySelectorAll(".facet-waterfall rect.facet-point")];
const labels = (el: HTMLElement) => [...el.querySelectorAll(".facet-waterfall text")].map((t) => t.textContent);

describe("waterfall review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a step named like the total keeps its own slot (BUG-765)", () => {
    const el = container();
    new FacetViz(el, { chart, xAxis: { categories: ["Total", "B", "Total"] }, series: [{ type: "waterfall", data: [10, 5, { isSum: true }] }] } as never);
    const xs = bars(el).map((r) => Number(r.getAttribute("x")));
    expect(new Set(xs).size).toBe(3);
  });

  it("a hidden step counts in the total but draws no bar (BUG-749)", () => {
    const el = container();
    new FacetViz(el, { chart, xAxis: { categories: ["A", "", "C", "Total"] }, series: [{ type: "waterfall", data: [10, { y: 5, hidden: true }, 3, { isSum: true }], dataLabels: { enabled: true } }] } as never);
    expect(bars(el)).toHaveLength(3);
    expect(labels(el)).toContain("18");
  });

  it("each bar's own label settings apply (BUG-763)", () => {
    const el = container();
    const dataLabels = { enabled: true, pointOf: (ctx: { index?: number }) => (ctx.index === 1 ? { enabled: false } : null) };
    new FacetViz(el, { chart, xAxis: { categories: ["A", "B", "Total"] }, series: [{ type: "waterfall", data: [10, 5, { isSum: true }], dataLabels }] } as never);
    expect(labels(el)).toEqual(["10", "15"]);
    document.body.innerHTML = "";
    const ends = container();
    new FacetViz(ends, { chart, xAxis: { categories: ["A", "B", "Total"] }, series: [{ type: "waterfall", data: [10, 5, { isSum: true }], dataLabels: { enabled: true, only: "last" } }] } as never);
    expect(labels(ends)).toEqual(["15"]);
  });

  it("a thinned axis keeps its last label (BUG-762)", () => {
    // Every 2nd of 6: 0, 2, 5 (4 left out beside the last).
    expect([0, 1, 2, 3, 4, 5].filter((i) => labelShown(i, 2, 6, true))).toEqual([0, 2, 5]);
    expect([0, 1, 2, 3, 4, 5].filter((i) => labelShown(i, 2, 6, false))).toEqual([0, 2, 4]);
  });
});
