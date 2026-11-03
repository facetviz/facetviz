// Fixes from the 2026-11-03 correlation chart review (app BUGS.md BUG-917, BUG-921).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";
import { readableOn } from "../src/core/colors.js";

function container(width = 400, height = 400): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const base = (type: string, width = 400, height = 400) => ({ type, width, height, animation: false, reflow: false });

describe("correlation review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("grid labels take whichever of dark or white reads better (BUG-921)", () => {
    // A mid red: white was 2.8:1, dark is 5.6:1.
    expect(readableOn("#e47d72")).toBe("#1f2328");
    // The deep red stays white (4.25:1 against dark's 3.7:1).
    expect(readableOn("#d9483b")).toBe("#fff");
    // Dark fills keep white; light ones dark.
    expect(readableOn("#1d3f8a")).toBe("#fff");
    expect(readableOn("#eaf3fb")).toBe("#1f2328");
  });

  it("a grid's labels shrink to fit small cells rather than all going (BUG-917)", () => {
    const names = Array.from({ length: 12 }, (_, i) => `V${i + 1}`);
    const el = container(700, 330);
    new FacetViz(el, {
      chart: base("heatmap", 700, 330),
      series: [{
        name: "Correlation",
        dataLabels: { enabled: true, formatter: (c: { y?: number }) => (c.y ?? 0).toFixed(2) },
        data: names.flatMap((y) => names.map((x) => ({ x, y, value: 0.5 }))),
      }],
    } as never);
    const labels = [...el.querySelectorAll(".facet-heatmap text")].filter((t) => t.textContent === "0.50");
    expect(labels.length).toBe(144);
    const px = parseFloat(labels[0].getAttribute("font-size") ?? "0");
    expect(px).toBeGreaterThanOrEqual(7);
    expect(px).toBeLessThanOrEqual(10);
    // Every cell still takes its hover.
    expect(el.querySelectorAll(".facet-heatmap rect.facet-point").length).toBe(144);
  });
});
