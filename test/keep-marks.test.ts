import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FacetViz } from '../src/index.js';

let el: HTMLElement;
beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
});
afterEach(() => vi.restoreAllMocks());

const marks = () => [...el.querySelectorAll<SVGElement>('.facet-point')];
const data = (n: number) => Array.from({ length: n }, (_, i) => [i, i + 1] as [number, number]);
const draw = () => new FacetViz(el, {
  chart: { type: 'column', animation: false },
  title: { text: 'Before' },
  xAxis: { type: 'linear' },
  series: [{ name: 'A', data: data(5) }, { name: 'B', data: data(5) }],
});
const same = (a: Element[], b: Element[]) => a.length === b.length && a.every((m, i) => m === b[i]);

describe('a small update', () => {
  it('leaves the marks in place when the title changes', () => {
    const chart = draw();
    const before = marks();
    const parents = before.map((m) => m.parentNode);
    chart.update({ title: { text: 'After' } });
    expect(el.textContent).toContain('After');
    expect(same(marks(), before)).toBe(true);
    expect(before.every((m, i) => m.parentNode === parents[i])).toBe(true);
  });

  it('keeps the other marks when a point is added', () => {
    const chart = draw();
    const before = marks();
    chart.addPoint(0, [5, 6]);
    expect(marks().length).toBe(11);
    expect(before.every((m) => m.isConnected)).toBe(true);
  });

  it('removes a hidden series and leaves the other', () => {
    draw();
    const before = marks();
    const click = () => el.querySelector('.facet-legend-item')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    click();
    expect(same(marks(), before.slice(5))).toBe(true);
    click();
    expect(marks().length).toBe(10);
    // Drawn again, under the one that stayed.
    expect(same(marks().slice(5), before.slice(5))).toBe(true);
  });

  it('keeps the tooltip and highlight of the mark under the pointer', () => {
    const chart = draw();
    const mark = marks()[1];
    mark.dispatchEvent(new MouseEvent('mouseenter', { clientX: 5, clientY: 5 }));
    chart.setData(0, [[0, 1], [1, 42], [2, 3]]);
    expect(el.querySelector('.facet-tooltip')!.textContent).toContain('42');
    expect(mark.style.filter).toContain('brightness');
    mark.dispatchEvent(new MouseEvent('mouseleave'));
    expect(mark.style.filter).toBe('');
  });

  it('keeps the keyboard on its point', () => {
    const chart = draw();
    const mark = marks()[2];
    mark.focus();
    chart.update({ title: { text: 'After' } });
    expect(document.activeElement === mark).toBe(true);
    expect(mark.getAttribute('tabindex')).toBe('0');
    mark.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement === marks()[3]).toBe(true);
  });
});

describe('the entry animation', () => {
  const animate = vi.fn(() => ({ cancel: () => {} }));
  beforeEach(() => {
    animate.mockClear();
    (Element.prototype as unknown as { animate: unknown }).animate = animate;
  });
  afterEach(() => { delete (Element.prototype as unknown as { animate?: unknown }).animate; });

  it('plays for a new chart and new data, not while streaming or for a title', () => {
    const chart = new FacetViz(el, { title: { text: 'A' }, series: [{ type: 'column', data: [1, 2] }] });
    expect(animate).toHaveBeenCalled();
    animate.mockClear();
    chart.addPoint(0, 3);
    chart.appendData(0, [4, 5], { maxPoints: 3 });
    chart.update({ title: { text: 'B' } });
    expect(animate).not.toHaveBeenCalled();
    chart.update({ series: [{ type: 'column', data: [3, 4] }] });
    expect(animate).toHaveBeenCalled();
  });
});
