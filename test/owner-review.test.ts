// Fixes from the 2026-11-09 owner review of the library (High findings).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FacetViz } from "../src/index.js";
import { maxOf, minOf } from "../src/core/utils.js";
import { FONTS } from "../src/core/defaults.js";
import { THEME as LIVE_THEME } from "../src/core/theme.js";

function container(width = 600, height = 400): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const chart = (type: string) => ({ type, width: 600, height: 400, animation: false, reflow: false });
const noNaN = (el: HTMLElement) => {
  const bad = [...el.querySelectorAll("*")].flatMap((n) =>
    [...n.attributes].filter((a) => /NaN|Infinity/.test(a.value)).map((a) => `${n.tagName}.${a.name}=${a.value}`),
  );
  expect(bad).toEqual([]);
};

describe("owner review: High fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a canvas click fires its handler once, however often the chart has drawn", () => {
    const el = container();
    const partClick = vi.fn();
    const partContextMenu = vi.fn();
    const c = new FacetViz(el, {
      chart: { ...chart("column"), events: { partClick, partContextMenu } },
      xAxis: { categories: ["a", "b"] },
      series: [{ data: [1, 2] }],
    } as never);
    c.update({ title: { text: "One" } });
    c.update({ title: { text: "Two" } });
    c.setSize(500, 300);
    const plot = el.querySelector('[data-fv-kind="plotArea"]')!;
    plot.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    plot.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
    expect(partClick).toHaveBeenCalledTimes(1);
    expect(partContextMenu).toHaveBeenCalledTimes(1);
    c.destroy();
  });

  it("NaN and Infinity are gaps: lines, stacks, pies and funnels draw no NaN", () => {
    const cases: Array<[string, object]> = [
      ["line", { xAxis: { categories: ["a", "b", "c", "d"] }, series: [{ data: [1, NaN, 3, Infinity] }] }],
      ["column", { plotOptions: { series: { stacking: "normal" } }, xAxis: { categories: ["a", "b", "c"] },
        series: [{ data: [1, NaN, -3] }, { data: [-2, 1, -Infinity] }] }],
      ["pie", { series: [{ data: [{ name: "a", y: 3 }, { name: "b", y: NaN }, { name: "c", y: 2, z: NaN }] }] }],
      ["funnel", { series: [{ data: [{ name: "a", y: 100 }, { name: "b", y: NaN }, { name: "c", y: 50 }] }] }],
      ["area", { xAxis: { categories: ["a", "b", "c"] }, series: [{ data: [[0, 1], [1, NaN], [2, 3]] }] }],
    ];
    for (const [type, opts] of cases) {
      document.body.innerHTML = "";
      const el = container();
      new FacetViz(el, { chart: chart(type), ...opts } as never);
      noNaN(el);
    }
  });

  it("a histogram skips NaN and Infinity instead of throwing", () => {
    const el = container();
    expect(() => new FacetViz(el, { chart: chart("histogram"), series: [{ type: "histogram", data: [1, 2, NaN, 3, Infinity] }] } as never)).not.toThrow();
    expect(el.querySelectorAll("rect.facet-point").length).toBeGreaterThan(0);
    noNaN(el);
  });

  it("a histogram of 300,000 values draws (no call-stack overflow)", () => {
    const el = container();
    const data = Array.from({ length: 300_000 }, (_, i) => (i * 7919) % 1000);
    expect(() => new FacetViz(el, { chart: chart("histogram"), series: [{ type: "histogram", data, bins: 10 }] } as never)).not.toThrow();
    expect(el.querySelectorAll("rect.facet-point").length).toBe(10);
  });

  it("minOf / maxOf match Math.min / Math.max and take any length", () => {
    expect(minOf([3, 1, 2])).toBe(1);
    expect(maxOf([3, 1, 2])).toBe(3);
    expect(minOf([])).toBe(Infinity);
    expect(maxOf([])).toBe(-Infinity);
    expect(minOf([1, NaN])).toBeNaN();
    const big = Array.from({ length: 500_000 }, (_, i) => i);
    expect(maxOf(big)).toBe(499_999);
  });

  it("a heatmap cell without a value is empty and leaves the others coloured", () => {
    const el = container();
    const data = [
      { x: "a", y: "r1", value: 1 },
      { x: "b", y: "r1", value: 5 },
      { x: "a", y: "r2", value: null },
      { x: "b", y: "r2", value: NaN },
    ];
    new FacetViz(el, { chart: chart("heatmap"), series: [{ type: "heatmap", data }] } as never);
    const fills = [...el.querySelectorAll(".facet-heatmap rect.facet-point")].map((r) => r.getAttribute("fill"));
    expect(fills).toHaveLength(4);
    expect(fills.some((f) => /NaN/.test(f ?? ""))).toBe(false);
    expect(new Set(fills.slice(0, 2)).size).toBe(2);
    expect(fills[2]).toBe(fills[3]);
    const labels = [...el.querySelectorAll(".facet-heatmap text")].map((t) => t.textContent);
    // Only the row's own label says r2: the empty cells have no label.
    expect(labels.filter((t) => t === "r2").length).toBe(1);
    expect(labels.filter((t) => t === "1" || t === "5")).toHaveLength(2);
  });

  it("a chart draws its hovers and drags in its own theme, not the last one rendered", () => {
    const a = container(), b = container(200, 150);
    const dark = new FacetViz(a, { chart: chart("column"), theme: "dark", xAxis: { categories: ["x"] }, series: [{ data: [1] }] } as never);
    const darkBg = LIVE_THEME.backgroundColor;
    const darkLabel = FONTS.axisLabel["font-size"];
    new FacetViz(b, { chart: { ...chart("column"), width: 200, height: 150 }, xAxis: { categories: ["x"] }, series: [{ data: [1] }] } as never);
    expect(LIVE_THEME.backgroundColor).not.toBe(darkBg);
    a.querySelector("svg")!.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(LIVE_THEME.backgroundColor).toBe(darkBg);
    expect(FONTS.axisLabel["font-size"]).toBe(darkLabel);
    dark.destroy();
  });

  it("the focus ring's rules are in the page once, from the first focus on, each chart with its own colour", () => {
    document.head.querySelector("style[data-facet-focus]")?.remove();
    const a = container(), b = container(), host = container();
    const shadow = host.attachShadow({ mode: "open" });
    const inShadow = document.createElement("div");
    shadow.append(inShadow);
    const options = { chart: { ...chart("column"), width: 600, height: 400 }, xAxis: { categories: ["x"] }, series: [{ data: [1] }] };
    const dark = new FacetViz(a, { ...options, theme: "dark" } as never);
    new FacetViz(b, options as never);
    new FacetViz(inShadow, options as never);
    const rules = () => [document, shadow].map((scope) => scope.querySelectorAll("style").length);
    const before = document.head.querySelectorAll("style").length;
    // Drawing adds no style element: one makes the browser work out the whole page's styles again.
    expect(rules()).toEqual([before, 0]);
    for (const el of [a, b, a]) el.querySelector<SVGElement>(".facet-a11y-point")!.focus();
    expect(rules()).toEqual([before + 1, 0]);
    expect(document.head.querySelector("style[data-facet-focus]")!.textContent).toContain(".facet-a11y-point:focus-visible");
    inShadow.querySelector<SVGElement>(".facet-a11y-point")!.focus();
    expect(rules()).toEqual([before + 1, 1]);
    const ring = (el: Element) => el.querySelector("svg")!.style.getPropertyValue("--facet-focus");
    expect(ring(a)).toBeTruthy();
    expect(ring(a)).not.toBe(ring(b));
    // An exported SVG has them along, in its own colour.
    expect(dark.getSVG()).toContain(".facet-a11y-point:focus-visible");
    expect(dark.getSVG()).toContain(`--facet-focus: ${ring(a)}`);
  });
});
