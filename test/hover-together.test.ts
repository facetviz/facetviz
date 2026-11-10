import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';

function container(width: number, height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

const draw = (hoverTogether?: boolean) => {
  const el = container(600, 400);
  new FacetViz(el, {
    chart: { animation: false, hoverTogether },
    xAxis: { categories: ['A', 'B'] },
    series: [
      { type: 'column', name: 'Bars', data: [3, 5] },
      { type: 'scatter', name: 'Dots', data: [4, 2] },
    ],
  });
  const bars = [...el.querySelectorAll('.facet-column .facet-point')] as SVGElement[];
  const dots = [...el.querySelectorAll('.facet-scatter .facet-point')] as SVGElement[];
  return { bars, dots };
};

const lit = (e: SVGElement) => e.style.filter.startsWith('brightness');

describe('chart.hoverTogether', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it("lights every series' mark at the hovered x, and puts them back", () => {
    const { bars, dots } = draw(true);
    expect(bars).toHaveLength(2);
    expect(dots).toHaveLength(2);
    bars[0].dispatchEvent(new MouseEvent('mouseenter'));
    expect([lit(bars[0]), lit(dots[0]), lit(bars[1]), lit(dots[1])]).toEqual([true, true, false, false]);
    bars[0].dispatchEvent(new MouseEvent('mouseleave'));
    expect([bars[0], dots[0]].some(lit)).toBe(false);
    dots[1].dispatchEvent(new MouseEvent('mouseenter'));
    expect([lit(bars[0]), lit(dots[0]), lit(bars[1]), lit(dots[1])]).toEqual([false, false, true, true]);
  });

  it('lights the hovered mark alone by default', () => {
    const { bars, dots } = draw();
    bars[0].dispatchEvent(new MouseEvent('mouseenter'));
    expect([lit(bars[0]), lit(dots[0])]).toEqual([true, false]);
  });
});
