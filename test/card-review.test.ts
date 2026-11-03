import { beforeEach, describe, expect, it } from "vitest";
import { FacetCard } from "../src/index.js";

// The app's card review (BUG-1061): text breaks between words, and a value
// too wide for its cell shrinks to fit rather than ending in an ellipsis.
describe("card text fits its cell", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("breaks text at words and shrinks a wide value", async () => {
    const element = document.createElement("div");
    document.body.appendChild(element);
    new FacetCard(element, { rows: [{ items: [{ type: "text", id: "t", text: "SUM(quantity)" }, { type: "value", id: "v", value: 1_284_000, size: 22 }] }] });
    const text = element.querySelector<HTMLElement>('[data-item="t"]')!;
    expect(text.style.overflowWrap).toBe("break-word");
    const value = element.querySelector<HTMLElement>('[data-item="v"]')!;
    // A cell narrower than the number: 1px narrower for every px of font.
    Object.defineProperty(value, "clientWidth", { get: () => 60 });
    Object.defineProperty(value, "scrollWidth", { get: () => Number.parseFloat(value.style.fontSize) * 4 });
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(value.style.fontSize).toBe("15px");
  });
});
