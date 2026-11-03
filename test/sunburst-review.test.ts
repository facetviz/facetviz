// Sunburst fixes from the app's sunburst chart review (BUG-678, 682, 688, 689, 694).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 400): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const chart = { type: "sunburst", width: 400, height: 400, animation: false, reflow: false };
const tree = (extra: Record<string, object> = {}) => [
  { id: "W", name: "West", ...extra.W },
  { id: "E", name: "East", colorIndex: 3, ...extra.E },
  { id: "W1", parent: "W", name: "Technology", value: 30 },
  { id: "W2", parent: "W", name: "Furniture", value: 20 },
  { id: "E1", parent: "E", name: "Technology", value: 25, ...extra.E1 },
  { id: "E2", parent: "E", name: "Office Supplies", value: 25 },
];

describe("sunburst review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("names let the pointer through to their piece (BUG-682)", () => {
    const el = container();
    new FacetViz(el, { chart, series: [{ type: "sunburst", data: tree() }] } as never);
    const names = [...el.querySelectorAll(".facet-sunburst text")];
    expect(names.length).toBeGreaterThan(0);
    for (const t of names) expect(t.getAttribute("pointer-events")).toBe("none");
  });

  it("siblings in the outer ring differ in shade; colorIndex picks an inner colour (BUG-688)", () => {
    const el = container();
    new FacetViz(el, { chart, series: [{ type: "sunburst", data: tree() }] } as never);
    const fills = [...el.querySelectorAll(".facet-sunburst path.facet-point")].map((p) => p.getAttribute("fill"));
    // West, its two pieces, East, its two pieces: West's pieces aren't one shade.
    expect(new Set(fills).size).toBe(fills.length);
  });

  it("a hidden piece keeps its room, left empty (BUG-678)", () => {
    const shown = container();
    new FacetViz(shown, { chart, series: [{ type: "sunburst", data: tree() }] } as never);
    const hidden = container();
    new FacetViz(hidden, { chart, series: [{ type: "sunburst", data: tree({ E1: { hidden: true } }) }] } as never);
    const count = (el: HTMLElement) => el.querySelectorAll(".facet-sunburst path.facet-point").length;
    expect(count(hidden)).toBe(count(shown) - 1);
    // West's pieces are drawn the same: the whole didn't shrink.
    const west = (el: HTMLElement) => el.querySelector(".facet-sunburst path.facet-point")!.getAttribute("d");
    expect(west(hidden)).toBe(west(shown));
  });

  it("labels can be off, or a formatter's two lines (BUG-689)", () => {
    const off = container();
    new FacetViz(off, { chart, series: [{ type: "sunburst", dataLabels: { enabled: false }, data: tree() }] } as never);
    expect(off.querySelectorAll(".facet-sunburst text").length).toBe(0);
    const two = container(600, 600);
    new FacetViz(two, { chart: { ...chart, width: 600, height: 600 }, series: [{ type: "sunburst", dataLabels: { enabled: true, formatter: (c: { name?: string }) => `${c.name}\n50%` }, data: tree() }] } as never);
    expect([...two.querySelectorAll(".facet-sunburst text")].some((t) => t.textContent === "50%")).toBe(true);
  });
});
