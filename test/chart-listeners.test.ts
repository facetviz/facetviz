import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FacetViz, registerSeriesType } from '../src/index.js';
import { BaseSeries, type SeriesRenderContext } from '../src/extend.js';

let el: HTMLElement;
beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
});
afterEach(() => vi.restoreAllMocks());

const data = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const marks = () => [...el.querySelectorAll<SVGElement>('.facet-point')];
const fire = (node: Element, type: string, init: MouseEventInit = {}) => node.dispatchEvent(new MouseEvent(type, init));

describe('listeners', () => {
  it('are on the chart: as many for 200 points as for 2', () => {
    const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
    const count = (n: number) => {
      add.mockClear();
      new FacetViz(el, { chart: { animation: false, boost: false }, series: [{ type: 'column', data: data(n) }] });
      return add.mock.calls.length;
    };
    const few = count(2);
    expect(count(200)).toBe(few);
    expect(el.querySelectorAll('.facet-point').length).toBe(202);
  });

  it('are added once, however often the chart is drawn', () => {
    const chart = new FacetViz(el, { chart: { animation: false }, series: [{ type: 'column', data: [1, 2] }] });
    const click = vi.fn();
    chart.on('point:click', click);
    chart.setData(0, [3, 4]);
    chart.setData(0, [5, 6]);
    fire(marks()[1], 'click', { bubbles: true });
    expect(click).toHaveBeenCalledTimes(1);
    expect(click.mock.calls[0][0]).toMatchObject({ pointIndex: 1, y: 6 });
  });

  it('hear what is drawn inside a mark', () => {
    const chart = new FacetViz(el, {
      chart: { animation: false },
      series: [{ type: 'treegraph', data: [{ id: 'a', name: 'A' }, { id: 'b', parent: 'a', name: 'B' }] } as never],
    });
    const click = vi.fn();
    chart.on('point:click', click);
    fire(marks()[0].querySelector('text')!, 'click', { bubbles: true });
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('report every kind of point event once', () => {
    const chart = new FacetViz(el, { chart: { animation: false }, series: [{ type: 'pie', data: [1, 2] }] });
    const heard: string[] = [];
    for (const kind of ['click', 'contextMenu', 'mouseOver', 'mouseOut'] as const)
      chart.on(`point:${kind}`, () => heard.push(kind));
    for (const type of ['mouseover', 'click', 'contextmenu', 'mouseout']) fire(marks()[0], type, { bubbles: true });
    expect(heard).toEqual(['mouseOver', 'click', 'contextMenu', 'mouseOut']);
  });

  it('leave a custom series that adds its own with one click per click', () => {
    class Own extends BaseSeries {
      capabilities() { return { grouped: false, cartesian: true, stackable: false }; }
      render(ctx: SeriesRenderContext) {
        const g = ctx.renderer.group({ class: 'facet-series' }, ctx.renderer.root);
        for (const p of this.points) {
          const mark = ctx.renderer.create('rect', { class: 'facet-point' }, g);
          ctx.registerHover(mark, p);
          mark.addEventListener('click', (e) => ctx.onPointEvent('click', p, e));
        }
      }
    }
    registerSeriesType('own-listeners' as never, Own as never);
    const chart = new FacetViz(el, { chart: { animation: false }, series: [{ type: 'own-listeners' as never, data: [1, 2] }] });
    const click = vi.fn();
    chart.on('point:click', click);
    fire(marks()[0], 'click', { bubbles: true });
    expect(click).toHaveBeenCalledTimes(1);
    fire(marks()[0], 'mouseenter');
    expect(el.querySelector('.facet-tooltip')!.textContent).toContain('1');
  });

  it('light up every mark at an x with hoverTogether', () => {
    new FacetViz(el, { chart: { animation: false, hoverTogether: true }, series: [{ type: 'column', data: [1, 2] }, { type: 'column', data: [3, 4] }] });
    const all = marks();
    fire(all[0], 'mouseenter');
    expect(all.map((m) => !!m.style.filter)).toEqual([true, false, true, false]);
    fire(all[0], 'mouseleave');
    expect(all.some((m) => m.style.filter)).toBe(false);
  });
});
