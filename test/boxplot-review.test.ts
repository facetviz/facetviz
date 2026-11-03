// Box plot fixes from the app's box plot review (BUG-783).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

describe("box plot review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a box's screen-reader label names whiskers, not minimum and maximum, with numbers written (BUG-783)", () => {
    const el = container();
    new FacetViz(el, {
      chart: { type: "boxplot", width: 400, height: 300, animation: false, reflow: false },
      xAxis: { categories: ["A"] },
      series: [{ type: "boxplot", name: "Sales", data: [{ min: 1, q1: 2, median: 3.5, q3: 5, max: 3444.125, outliers: [9000], outlierCount: 1 }] }],
    } as never);
    const label = [...el.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).find((l) => l?.includes("quartile"));
    expect(label).toMatch(/lower whisker 1/);
    expect(label).toMatch(/upper whisker 3,444\.13/);
    expect(label).toMatch(/1 outlier$/);
    expect(label).not.toMatch(/minimum|maximum/);
  });
});
