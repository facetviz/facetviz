import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';

function container(width: number, height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

const NAMES = ['Northwest', 'Southeast', 'Central', 'Mountain'];
const draw = (width: number, labels: object) => {
  const el = container(width, 400);
  new FacetViz(el, {
    chart: { animation: false, autoCompact: false },
    xAxis: { categories: NAMES, labels: { style: { fontSize: '36px' }, ...labels } },
    series: [{ type: 'column', name: 'S', data: [3, 5, 4, 2] }],
  });
  const texts = [...el.querySelectorAll('[data-fv-kind="axis"][data-fv-id="xAxis[0]"] text')] as SVGTextElement[];
  return texts.filter((t) => NAMES.some((n) => t.textContent?.startsWith(n.slice(0, 2))));
};
const px = (t: SVGTextElement) => parseFloat(t.getAttribute('font-size') ?? t.style.fontSize ?? '0');

describe('labels.shrinkToFit', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('keeps the set size when the names fit', () => {
    const t = draw(2400, { shrinkToFit: true });
    expect(t).toHaveLength(4);
    expect(t.every((x) => px(x) === 36)).toBe(true);
  });

  it('draws names smaller, whole and level, when the slots narrow; never under the floor', () => {
    const t = draw(700, { shrinkToFit: true });
    expect(t).toHaveLength(4);
    const size = px(t[0]);
    expect(size).toBeLessThan(36);
    expect(size).toBeGreaterThanOrEqual(9);
    expect(t.map((x) => x.textContent)).toEqual(NAMES);
    expect(t.every((x) => !x.getAttribute('transform'))).toBe(true);
    const tiny = draw(160, { shrinkToFit: 12 });
    expect(tiny.every((x) => px(x) === 12)).toBe(true);
  });

  it('fits a maxWidth narrower than the slot too', () => {
    const t = draw(2400, { shrinkToFit: true, maxWidth: 80 });
    expect(px(t[0])).toBeLessThan(36);
    expect(t.map((x) => x.textContent)).toEqual(NAMES);
  });

  it('is off by default: the set size, cut short', () => {
    const t = draw(700, {});
    expect(t.every((x) => px(x) === 36)).toBe(true);
  });
});
