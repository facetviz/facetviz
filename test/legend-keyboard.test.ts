import { afterEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

afterEach(() => { document.body.innerHTML = ''; });
const draw = (options: Partial<ChartOptions> = {}) => {
  const el = document.body.appendChild(document.createElement('div'));
  const chart = new FacetViz(el, {
    chart: { type: 'column', width: 500, height: 300, animation: false },
    series: [{ name: 'North', data: [1, 2] }, { name: 'South', data: [2, 1] }],
    ...options,
  } as ChartOptions);
  return { chart, items: () => [...el.querySelectorAll<SVGElement>('.facet-legend-item')] };
};
const press = (el: Element, key: string, repeat = false) => {
  const e = new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};

describe('legend from the keyboard', () => {
  it('announces items as buttons with their state', () => {
    const { items } = draw();
    expect(items().map((i) => [i.getAttribute('role'), i.getAttribute('tabindex'), i.getAttribute('aria-pressed'), i.textContent]))
      .toEqual([['button', '0', 'true', 'North'], ['button', '0', 'true', 'South']]);
  });

  it('toggles with Enter and Space, keeping focus on the item', () => {
    const { chart, items } = draw();
    items()[1].focus();
    expect(press(items()[1], 'Enter').defaultPrevented).toBe(true);
    expect(chart.series[1].visible).toBe(false);
    expect(items()[1].getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe(items()[1]);
    press(items()[1], ' ', true);
    expect(chart.series[1].visible).toBe(false);
    press(items()[1], ' ');
    expect(chart.series[1].visible).toBe(true);
    expect(press(items()[1], 'Tab').defaultPrevented).toBe(false);
  });

  it("doesn't move focus into the chart on a click", () => {
    const { items } = draw();
    items()[0].dispatchEvent(new MouseEvent('click'));
    expect(document.activeElement).toBe(document.body);
  });

  it('works on slices', () => {
    const { chart, items } = draw({ chart: { type: 'pie', width: 500, height: 300, animation: false }, series: [{ name: 'P', data: [{ name: 'A', y: 1 }, { name: 'B', y: 2 }] }] });
    press(items()[0], 'Enter');
    expect(chart.series[0].hiddenPoints.has(0)).toBe(true);
    expect(items()[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('leaves out what toggles nothing, and follows the accessibility options', () => {
    const keys = draw({ legend: { colorKeys: [{ label: 'Size', items: [{ label: 'Big', color: '#f00' }] }], colorScales: [{ min: '0', max: '9', colors: ['#fff', '#000'] }] } } as Partial<ChartOptions>);
    expect(keys.items().map((i) => i.getAttribute('role'))).toEqual([null, null, 'button', 'button']);
    expect(draw({ accessibility: { keyboardNavigation: false } }).items().map((i) => [i.getAttribute('role'), i.getAttribute('tabindex')])).toEqual([['button', null], ['button', null]]);
    expect(draw({ accessibility: { enabled: false } }).items()[0].hasAttribute('role')).toBe(false);
  });
});
