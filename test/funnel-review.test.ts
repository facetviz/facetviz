// Fixes from the app's 2026-11-03 funnel chart review (app BUGS.md BUG-803–809).
import { beforeEach, describe, expect, it } from "vitest";
import { FacetViz } from "../src/index.js";

function container(width = 400, height = 300): HTMLElement {
  const element = document.createElement("div");
  Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
  Object.defineProperty(element, "clientHeight", { value: height, configurable: true });
  document.body.appendChild(element);
  return element;
}

const base = (width = 400, height = 300) => ({ type: "funnel", width, height, animation: false, reflow: false });

describe("funnel review fixes", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("labels never take the pointer; fill opacity applies (BUG-804, BUG-803)", () => {
    const el = container();
    new FacetViz(el, { chart: base(), series: [{ type: "funnel", fillOpacity: 0.5, data: [{ name: "A", y: 100 }, { name: "B", y: 60 }] }] } as never);
    const texts = [...el.querySelectorAll(".facet-funnel text")];
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t.getAttribute("pointer-events")).toBe("none");
    expect(el.querySelector(".facet-funnel .facet-point")!.getAttribute("fill-opacity")).toBe("0.5");
  });

  it("stages thinner than a line of text aren't labelled (BUG-808)", () => {
    const el = container(400, 200);
    new FacetViz(el, { chart: base(400, 200), series: [{ type: "funnel", data: Array.from({ length: 40 }, (_, i) => ({ name: `S${i}`, y: 100 - i })) }] } as never);
    expect(el.querySelectorAll(".facet-funnel text")).toHaveLength(0);
    expect(el.querySelectorAll(".facet-funnel .facet-point")).toHaveLength(40);
  });

  it("an outside label is cut to the room before the plot's edge (BUG-809)", () => {
    const el = container(300, 200);
    const long = "1. Visited the pricing page from a campaign email";
    new FacetViz(el, { chart: base(300, 200), series: [{ type: "funnel", data: [{ name: "Big", y: 100 }, { name: long, y: 2 }] }] } as never);
    const texts = [...el.querySelectorAll(".facet-funnel text")].map((t) => t.textContent ?? "");
    expect(texts.some((t) => t.endsWith("…"))).toBe(true);
    expect(texts).not.toContain(`${long}: 2`);
  });
});
