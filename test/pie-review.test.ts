// Fixes from the app's 2026-11-01 pie chart review (app BUGS.md BUG-612–624).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 400): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const base = (type: string, width = 400, height = 400) => ({ type, width, height, animation: false, reflow: false });

describe("pie review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("a series total leaves the rest of the turn empty and shares are of it", () => {
    const el = container();
    const shares: number[] = [];
    new FacetViz(el, {
      chart: base("pie"),
      series: [{
        total: 200,
        data: [{ name: "A", y: 100 }, { name: "B", y: 50 }],
        dataLabels: { enabled: true, formatter: (c: { percentage?: number }) => { shares.push(c.percentage ?? 0); return `${Math.round(c.percentage ?? 0)}%`; } },
      }],
    } as never);
    expect(shares).toEqual([50, 25]);
    expect(el.querySelectorAll(".facet-pie-rest")).toHaveLength(1);
  });

  it("a tooltip's percentage is of the positive, visible slices (BUG-612)", () => {
    const el = container();
    const seen: number[] = [];
    new FacetViz(el, {
      chart: base("pie"),
      tooltip: { formatter: (c: { percentage?: number }) => { seen.push(Math.round(c.percentage ?? 0)); return "x"; } },
      series: [{ data: [{ name: "A", y: 75 }, { name: "B", y: 25 }, { name: "C", y: -50 }] }],
    } as never);
    el.querySelector(".facet-pie .facet-point")!.dispatchEvent(new MouseEvent("mouseenter"));
    expect(seen[seen.length - 1]).toBe(75);
  });

  it("a donut's centre reads its idle text at rest, on two lines (BUG-617)", () => {
    const el = container();
    new FacetViz(el, {
      chart: base("donut"),
      series: [{ type: "donut", centerLabel: { idle: "150\nTotal" }, data: [{ name: "A", y: 100 }, { name: "B", y: 50 }] }],
    } as never);
    expect(el.querySelector(".facet-donut-center-value")?.textContent).toBe("150");
    expect(el.querySelector(".facet-donut-center-caption")?.textContent).toBe("Total");
    const slice = el.querySelector(".facet-pie .facet-point")!;
    slice.dispatchEvent(new MouseEvent("mouseenter"));
    expect(el.querySelector(".facet-donut-center-value")?.textContent).not.toBe("150");
    slice.dispatchEvent(new MouseEvent("mouseleave"));
    expect(el.querySelector(".facet-donut-center-value")?.textContent).toBe("150");
  });

  it("small slices' outside labels move clear of each other instead of dropping (BUG-621)", () => {
    const el = container(600, 400);
    new FacetViz(el, {
      chart: base("pie", 600, 400),
      series: [{
        dataLabels: { enabled: true, position: "outside", format: "{name}" },
        data: [{ name: "Big", y: 90 }, { name: "S1", y: 3 }, { name: "S2", y: 3 }, { name: "S3", y: 2 }, { name: "S4", y: 2 }],
      }],
    } as never);
    const texts = [...el.querySelectorAll(".facet-pie text")].map((t) => t.textContent);
    for (const name of ["Big", "S1", "S2", "S3", "S4"]) expect(texts).toContain(name);
  });

  it("a moved outside label takes its leader line along (BUG-624)", () => {
    const el = container(600, 400);
    new FacetViz(el, {
      chart: base("pie", 600, 400),
      series: [{
        dataLabels: { enabled: true, position: "outside", format: "{name}", offsetX: 20, offsetY: 10 },
        data: [{ name: "A", y: 70 }, { name: "B", y: 30 }],
      }],
    } as never);
    const line = el.querySelector(".facet-pie polyline")!;
    const pts = line.getAttribute("points")!.split(" ").map((p) => p.split(",").map(Number));
    const stub = pts[2];
    const text = [...el.querySelectorAll(".facet-pie text")].find((t) => t.textContent === "A")!;
    expect(Math.abs(Number(text.getAttribute("x")) - stub[0])).toBeLessThanOrEqual(4.01);
  });

  it("outside labels stay inside the plot (BUG-622)", () => {
    const el = container(260, 300);
    new FacetViz(el, {
      chart: base("pie", 260, 300),
      series: [{
        dataLabels: { enabled: true, position: "outside", format: "{name}" },
        data: [{ name: "Office Supplies: 26.0M (43%)", y: 43 }, { name: "Furniture and fittings: 21.0M (35%)", y: 35 }, { name: "Technology: 13.2M (22%)", y: 22 }],
      }],
    } as never);
    const texts = [...el.querySelectorAll(".facet-pie text")];
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.some((t) => t.textContent?.endsWith("…"))).toBe(true);
  });

  it("a side legend with many entries wraps into columns, then counts the rest (BUG-623)", () => {
    const el = container(600, 200);
    new FacetViz(el, {
      chart: base("pie", 600, 200),
      legend: { enabled: true, align: "right", verticalAlign: "top", layout: "vertical" },
      series: [{ data: Array.from({ length: 60 }, (_, i) => ({ name: `Day ${i + 1}`, y: 60 - i })) }],
    } as never);
    const items = [...el.querySelectorAll<SVGGElement>(".facet-legend-item")];
    const xs = new Set(items.map((g) => g.querySelector("rect")!.getAttribute("x")));
    expect(xs.size).toBeGreaterThan(1);
    expect(el.querySelector(".facet-legend-more")?.textContent).toMatch(/^\+\d+ more/);
    const lowest = Math.max(...items.map((g) => Number(g.querySelector("rect")!.getAttribute("y"))));
    expect(lowest).toBeLessThan(200);
  });
});
