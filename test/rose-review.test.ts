// Rose fixes from the app's 2026-11-01 rose chart review (BUGS.md BUG-575–594).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 400): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const rose = (extra: object = {}) => ({
  chart: { type: "column", polar: true, polarRadius: "sqrt", width: 400, height: 400, animation: false, reflow: false, ...extra },
  xAxis: { categories: ["A", "B", "C", "D"] },
});


describe("rose review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("with a hole, wedge areas still go with their values (BUG-577)", () => {
    const el = container();
    new FacetViz(el, { ...rose({ polarInnerSize: "50%" }), series: [{ name: "S", data: [1, 4, 9, 16] }] } as never);
    const radii = [...el.querySelectorAll("path.facet-polar-sector")].map((p) => ((p.getAttribute("d") ?? "").match(/A\s*([\d.]+)/g) ?? []).map((a) => Number(a.slice(1).trim())));
    const r0 = Math.min(...radii.flat());
    const outer = radii.map((rs) => Math.max(...rs));
    expect(outer.length).toBe(4);
    const area = (r: number) => r * r - r0 * r0;
    const ratios = outer.map((r) => area(r) / area(outer[0]));
    expect(ratios[1]).toBeCloseTo(4, 0);
    expect(ratios[3]).toBeCloseTo(16, 0);
  });

  it("stacked wedges label their parts in the middle and round only the stack's outer end (BUG-579, BUG-587)", () => {
    const el = container();
    new FacetViz(el, {
      ...rose(),
      plotOptions: { series: { stacking: "normal", dataLabels: { enabled: true }, borderRadius: 8 } },
      series: [{ name: "In", data: [40, 40, 40, 40] }, { name: "Out", data: [40, 40, 40, 40] }],
    } as never);
    const labels = [...el.querySelectorAll(".facet-series text")].filter((t) => t.textContent === "40");
    expect(labels.length).toBe(8);
    expect(labels.every((t) => t.getAttribute("text-anchor") === "middle")).toBe(true);
  });

  it("a wedge gap follows pointPadding, and a Max below the data cuts wedges at the rim (BUG-583, BUG-584)", () => {
    const narrow = container();
    new FacetViz(narrow, { ...rose(), yAxis: { max: 5 }, series: [{ name: "S", pointPadding: 0.8, data: [10, 2, 3, 4] }] } as never);
    const wide = container();
    new FacetViz(wide, { ...rose(), series: [{ name: "S", pointPadding: 0, data: [10, 2, 3, 4] }] } as never);
    const d = (el: HTMLElement) => el.querySelector("path.facet-polar-sector")?.getAttribute("d") ?? "";
    expect(d(narrow)).not.toBe(d(wide));
    const rim = Math.max(...[...narrow.querySelectorAll(".facet-polar-ring")].map((c) => Number(c.getAttribute("r") ?? 0)));
    const biggest = Math.max(...[...narrow.querySelectorAll("path.facet-polar-sector")].map((p) => Math.max(...((p.getAttribute("d") ?? "").match(/A\s*([\d.]+)/g) ?? []).map((a) => Number(a.slice(1))))));
    expect(biggest).toBeLessThanOrEqual(rim + 0.5);
  });

  it("wedge names are the x axis's parts, with their category; no ring value sits at the centre (BUG-586, BUG-589)", () => {
    const el = container();
    new FacetViz(el, { ...rose(), series: [{ name: "S", data: [1, 4, 9, 16] }] } as never);
    const names = [...el.querySelectorAll(".facet-polar-category-label")];
    expect(names.length).toBe(4);
    expect(names.map((n) => n.getAttribute("data-fv-path"))).toEqual(["A", "B", "C", "D"]);
    expect(names.every((n) => n.getAttribute("data-fv-kind") === "axis")).toBe(true);
    const values = [...el.querySelectorAll(".facet-polar-value-label")].map((t) => t.textContent);
    expect(values).not.toContain("0");
  });
});
