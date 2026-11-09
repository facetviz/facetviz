// A data label wider than its bar near the plot's edge is moved in, not cut
// by the plot's clip (app BUGS.md BUG-1235).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

/** The plot's clip rectangle (with its 2px of slack taken off). */
function plotOf(el: HTMLElement) {
  const r = el.querySelector("clipPath rect")!;
  const n = (a: string) => parseFloat(r.getAttribute(a)!);
  return { x: n("x") + 2, y: n("y") + 2, width: n("width") - 4, height: n("height") - 4 };
}

/** A label's box from its anchor, as jsdom measures text (0.6em a letter). */
function boxOf(t: Element) {
  const size = parseFloat(t.getAttribute("font-size") ?? "11") || 11;
  const w = (t.textContent ?? "").length * size * 0.6;
  const x = parseFloat(t.getAttribute("x")!);
  const a = t.getAttribute("text-anchor");
  const left = a === "start" ? x : a === "end" ? x - w : x - w / 2;
  return { left, right: left + w };
}

describe("data labels stay inside the plot", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a long label on the first and last column is moved in from the plot's edges", () => {
    const el = container();
    new FacetViz(el, {
      chart: { type: "column", width: 400, height: 300, animation: false, reflow: false },
      xAxis: { categories: ["A", "B", "C", "D", "E", "F", "G", "H"] },
      series: [{
        name: "S",
        data: [38.7, 10, 10, 10, 10, 10, 10, 30],
        dataLabels: { enabled: true, formatter: (c: { y?: number | null }) => `${c.y}M in Northwest region` },
      }],
    } as never);
    const plot = plotOf(el);
    const labels = [...el.querySelectorAll("text")].filter((t) => (t.textContent ?? "").includes("in Northwest"));
    expect(labels.length).toBeGreaterThan(0);
    for (const t of labels) {
      const b = boxOf(t);
      expect(b.left).toBeGreaterThanOrEqual(plot.x - 0.5);
      expect(b.right).toBeLessThanOrEqual(plot.x + plot.width + 0.5);
    }
    // The first bar's label is there, whole.
    expect(labels.some((t) => t.textContent!.startsWith("38.7M"))).toBe(true);
  });
});
