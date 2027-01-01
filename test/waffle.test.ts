import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz, type SeriesOptions } from '../src/index.js';
import { shareSquares } from '../src/series/waffle.js';

let el: HTMLElement;
beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
});
const draw = (series: Partial<SeriesOptions>) => new FacetViz(el, {
  chart: { type: 'waffle', width: 400, height: 400, animation: false },
  series: [{ data: [], ...series }],
});
const squares = (selector = '.facet-point') => [...el.querySelectorAll(selector)].map((p) => p.getAttribute('d')!.match(/Z/g)!.length);

describe('waffle', () => {
  it('gives each value its share of the squares, adding up to all of them', () => {
    expect(shareSquares([1, 1, 1], 100, 3)).toEqual([34, 33, 33]);
    expect(shareSquares([50, 30, 20], 100, 100)).toEqual([50, 30, 20]);
    expect(shareSquares([0, 0], 100, 0)).toEqual([0, 0]);
    draw({ data: [{ name: 'A', y: 3 }, { name: 'B', y: 1 }] });
    expect(squares()).toEqual([75, 25]);
    expect(el.querySelector('.facet-waffle-rest')).toBeNull();
  });

  it('leaves squares empty up to the total', () => {
    draw({ waffle: { rows: 5, columns: 4, total: 10 }, data: [{ name: 'A', y: 4 }, { name: 'B', y: 1 }] });
    expect(squares()).toEqual([8, 2]);
    expect(squares('.facet-waffle-rest')).toEqual([10]);
  });

  it('draws nothing out of a missing or negative value', () => {
    draw({ data: [{ name: 'A', y: 4 }, { name: 'B', y: -2 }, { name: 'C' }] });
    expect(squares()).toEqual([100]);
  });

  it('has a legend of its parts, which shares the grid again when one is hidden', () => {
    draw({ data: [{ name: 'A', y: 2 }, { name: 'B', y: 1 }, { name: 'C', y: 1 }] });
    const items = el.querySelectorAll('.facet-legend-item');
    expect([...items].map((i) => i.textContent)).toEqual(['A', 'B', 'C']);
    const second = el.querySelectorAll('.facet-point')[1].getAttribute('fill');
    items[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(squares()).toEqual([50, 50]);
    expect(el.querySelector('.facet-point')!.getAttribute('fill')).toBe(second);
  });
});
