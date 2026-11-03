// Fixes from the app's 2026-11-03 treemap chart review (app BUGS.md BUG-712–725).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";
import { squarify } from "../src/series/treemap.js";

function container(width = 400, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const base = (width = 400, height = 300) => ({ type: "treemap", width, height, animation: false, reflow: false });

describe("treemap review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a blank point keeps its room, outlined, with no hover (BUG-712)", () => {
    const el = container();
    new FacetViz(el, {
      chart: base(),
      series: [{ type: "treemap", data: [{ id: "a", name: "A", value: 60 }, { id: "b", name: "B", value: 40, blank: true }] }],
    } as never);
    expect(el.querySelectorAll(".facet-treemap .facet-point")).toHaveLength(1);
    const blank = el.querySelector(".facet-treemap-blank")!;
    expect(blank.getAttribute("fill")).toBe("none");
    expect(blank.getAttribute("pointer-events")).toBe("none");
  });

  it("a point marked last goes after its siblings, whatever its size (BUG-723)", () => {
    const rect = { x: 0, y: 0, width: 100, height: 100 };
    const plain = squarify([10, 60, 30], rect);
    const last = squarify([10, 60, 30], rect, [false, true, false]);
    // Largest first: 60 at the origin; marked last, it isn't.
    expect(plain[1].x + plain[1].y).toBe(0);
    expect(last[1].x + last[1].y).toBeGreaterThan(0);
  });

  it("a group's frame takes its own colour, and texts never take the pointer (BUG-715, BUG-724)", () => {
    const el = container();
    new FacetViz(el, {
      chart: base(),
      series: [{
        type: "treemap",
        dataLabels: { enabled: true },
        data: [
          { id: "g", name: "Group", color: "#ff0000" },
          { id: "a", parent: "g", name: "Alpha", value: 60 },
          { id: "b", parent: "g", name: "Beta", value: 40 },
        ],
      }],
    } as never);
    const frame = el.querySelector(".facet-treemap-group")!;
    expect(frame.getAttribute("fill")).not.toBe(null);
    expect(frame.getAttribute("fill")).not.toMatch(/^#(4|5|3)/i);
    const texts = [...el.querySelectorAll(".facet-treemap text")];
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t.getAttribute("pointer-events")).toBe("none");
  });

  it("big labels are spaced by their size and drop where they don't fit (BUG-725)", () => {
    const el = container(300, 200);
    new FacetViz(el, {
      chart: base(300, 200),
      series: [{ type: "treemap", dataLabels: { enabled: true, fontSize: "20px", formatter: () => "12.3M" }, data: [{ id: "a", name: "Alpha", value: 90 }, { id: "b", name: "Tiny", value: 3 }] }],
    } as never);
    const texts = [...el.querySelectorAll(".facet-treemap text")];
    const alpha = texts.filter((t) => ["Alpha", "12.3M"].includes(t.textContent ?? ""));
    expect(alpha).toHaveLength(2);
    const [y1, y2] = alpha.map((t) => Number(t.getAttribute("y")));
    expect(Math.abs(y2 - y1)).toBeGreaterThanOrEqual(20);
    // The tiny box is too small for 20px text.
    expect(texts.some((t) => t.textContent === "Tiny")).toBe(false);
  });

  it("a value that is its name isn't written twice (BUG-735)", () => {
    const el = container();
    new FacetViz(el, {
      chart: base(),
      series: [{ type: "treemap", dataLabels: { enabled: true, formatter: (c: { name?: string }) => String(c.name) }, data: [{ id: "a", name: "Alpha", value: 1 }] }],
    } as never);
    expect([...el.querySelectorAll(".facet-treemap text")].filter((t) => t.textContent === "Alpha")).toHaveLength(1);
  });

  it("fill opacity applies to the rectangles (BUG-717)", () => {
    const el = container();
    new FacetViz(el, { chart: base(), series: [{ type: "treemap", fillOpacity: 0.4, data: [{ id: "a", name: "A", value: 1 }] }] } as never);
    expect(el.querySelector(".facet-treemap .facet-point")!.getAttribute("fill-opacity")).toBe("0.4");
  });
});
