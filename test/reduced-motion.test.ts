import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FacetViz } from '../src/index.js';

let el: HTMLElement;
const animate = vi.fn(() => ({}));
const reduce = (matches: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches && query.includes('reduce') }));

beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
  animate.mockClear();
  (Element.prototype as unknown as { animate: unknown }).animate = animate;
});
afterEach(() => {
  delete (Element.prototype as unknown as { animate?: unknown }).animate;
  vi.unstubAllGlobals();
});

const draw = () => new FacetViz(el, {
  series: [{ type: 'column', data: [1, 2, 3], states: { hover: { scale: 1.1 } } }],
});

describe('prefers-reduced-motion', () => {
  it('draws the chart at once, even with animation asked for', () => {
    reduce(true);
    draw().update({ chart: { animation: { duration: 900 } } });
    expect(animate).not.toHaveBeenCalled();
  });

  it('animates otherwise', () => {
    reduce(false);
    draw();
    expect(animate).toHaveBeenCalled();
  });

  it('highlights a hovered mark without moving it there', () => {
    reduce(true);
    draw();
    const mark = el.querySelector<SVGElement>('.facet-point')!;
    mark.dispatchEvent(new MouseEvent('mouseenter'));
    expect(mark.style.filter).toContain('brightness');
    expect(mark.style.transition).toBe('');
  });
});
