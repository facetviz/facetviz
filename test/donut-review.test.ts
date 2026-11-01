// Pie / donut fixes from the app's 2026-11-01 donut chart review (BUG-655, BUG-656).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 400): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

describe("donut review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("the centre text is shrunk or cut to fit the hole, and a tiny hole has none (BUG-655)", () => {
    const el = container();
    new FacetViz(el, {
      chart: { type: "donut", width: 400, height: 400, animation: false, reflow: false },
      series: [{ type: "donut", innerSize: "30%", data: [{ name: "A", y: 1 }, { name: "B", y: 2 }], centerLabel: { idle: "A very long centre value that cannot fit\nand a long caption under it too" } }],
    } as never);
    const value = el.querySelector(".facet-donut-center-value")!;
    expect(value.textContent!.endsWith("…")).toBe(true);
    const tiny = container(120, 120);
    new FacetViz(tiny, {
      chart: { type: "donut", width: 120, height: 120, animation: false, reflow: false },
      series: [{ type: "donut", innerSize: "10%", data: [{ name: "A", y: 1 }], centerLabel: { idle: "83.3M" } }],
    } as never);
    expect(tiny.querySelector(".facet-donut-center-value")).toBeNull();
  });

  it("an outside label moved near the top is drawn outside the ring (BUG-656)", () => {
    const el = container();
    new FacetViz(el, {
      chart: { type: "pie", width: 400, height: 400, animation: false, reflow: false },
      series: [{ type: "pie", dataLabels: { enabled: true, position: "outside" }, data: [{ name: "Big", y: 100 }, { name: "Tiny one", y: 0.3 }, { name: "Tiny two", y: 0.3 }, { name: "Tiny three", y: 0.3 }] }],
    } as never);
    const lines = [...el.querySelectorAll("polyline")].map((p) => p.getAttribute("points")!.split(" ").map((xy) => xy.split(",").map(Number)));
    expect(lines.length).toBeGreaterThan(1);
    // Every elbow lies outside the pie's rim (its first point).
    const svg = el.querySelector("svg")!;
    const cx = Number(svg.getAttribute("width") ?? 400) / 2;
    for (const [rim, elbow] of lines) {
      const rimR = Math.hypot(rim[0] - cx, rim[1] - 200);
      expect(Math.hypot(elbow[0] - cx, elbow[1] - 200)).toBeGreaterThanOrEqual(rimR - 1);
    }
  });
});
