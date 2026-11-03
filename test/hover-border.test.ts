import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';

function container(width: number, height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

const draw = (hover: object) => {
  const el = container(600, 400);
  new FacetViz(el, {
    chart: { animation: false },
    xAxis: { categories: ['A', 'B'] },
    series: [{ type: 'column', name: 'S', color: '#336699', data: [3, 5], states: { hover } }],
  });
  return el.querySelector('.facet-point') as SVGElement;
};

describe('hover border and scale', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('outlines a hovered point in a darker shade of its color, scales it, and puts it back', () => {
    const bar = draw({ borderWidth: 2, scale: 1.04 });
    bar.dispatchEvent(new MouseEvent('mouseenter'));
    expect(bar.style.stroke).toContain('color-mix');
    expect(bar.style.strokeWidth).toBe('2');
    expect(bar.style.transform).toBe('scale(1.04)');
    bar.dispatchEvent(new MouseEvent('mouseleave'));
    expect(bar.style.stroke).toBe('');
    expect(bar.style.strokeWidth).toBe('');
    expect(bar.style.transform).toBe('');
  });

  it('takes a border color, and draws none by default', () => {
    const named = draw({ borderWidth: 1.5, borderColor: 'rgb(255, 0, 0)' });
    named.dispatchEvent(new MouseEvent('mouseenter'));
    expect(named.style.stroke).toBe('rgb(255, 0, 0)');
    document.body.innerHTML = '';
    const plain = draw({});
    plain.dispatchEvent(new MouseEvent('mouseenter'));
    expect(plain.style.stroke).toBe('');
    expect(plain.style.transform).toBe('');
  });
});

describe('hover border and scale on a circle piece', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const pie = (hover: object) => {
    const el = container(400, 400);
    new FacetViz(el, {
      chart: { animation: false },
      series: [{ type: 'pie', name: 'S', data: [{ name: 'A', y: 3 }, { name: 'B', y: 5 }, { name: 'C', y: 2 }], states: { hover } }],
    });
    return el;
  };

  it('lays the border over every slice, clipped inside the hovered one, and takes it away', () => {
    const el = pie({ borderWidth: 1.5 });
    const first = el.querySelector('.facet-point') as SVGElement;
    first.dispatchEvent(new MouseEvent('mouseenter'));
    // The slice keeps its separator; the border is its own outline.
    expect(first.style.stroke).toBe('');
    const line = el.querySelector('.facet-hover-outline') as SVGElement;
    expect(line).not.toBeNull();
    expect(line.getAttribute('d')).toBe(first.getAttribute('d'));
    // 1.5 inside the slice, plus the inner half of its 1px separator.
    expect(line.getAttribute('stroke-width')).toBe('4');
    expect(line.getAttribute('fill')).toBe('none');
    expect(line.getAttribute('pointer-events')).toBe('none');
    // Drawn after every slice, so none covers it.
    const slices = [...el.querySelectorAll('.facet-point')];
    expect(slices.at(-1)!.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const id = /url\(#(.+)\)/.exec(line.getAttribute('clip-path')!)![1];
    expect(el.querySelector(`clipPath[id="${id}"] path`)?.getAttribute('d')).toBe(first.getAttribute('d'));
    first.dispatchEvent(new MouseEvent('mouseleave'));
    expect(el.querySelector('.facet-hover-outline')).toBeNull();
    expect(el.querySelector(`clipPath[id="${id}"]`)).toBeNull();
  });

  it('scales a slice out from the pie centre, not its own middle', () => {
    const el = pie({ scale: 1.05, borderWidth: 1 });
    const first = el.querySelector('.facet-point') as SVGElement;
    first.dispatchEvent(new MouseEvent('mouseenter'));
    expect(first.style.transform).toMatch(/^translate\(.+px, .+px\) scale\(1\.05\) translate\(-.+px, -.+px\)$/);
    const line = el.querySelector('.facet-hover-outline') as SVGElement;
    expect(line.getAttribute('transform')).toMatch(/^translate\(\S+ \S+\) scale\(1\.05\) translate\(-\S+ -\S+\)$/);
    expect(line.style.transform).toBe('');
    first.dispatchEvent(new MouseEvent('mouseleave'));
    expect(first.style.transform).toBe('');
  });
});
