import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';

function container(width: number, height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

const draw = (subLabel?: (c: string, i: number) => { text: string; color?: string } | null) => {
  const el = container(600, 300);
  const chart = new FacetViz(el, {
    chart: { animation: false },
    xAxis: { categories: ['West', 'East', 'South'], labels: { subLabel } },
    series: [{ type: 'column', name: 'S', data: [3, 5, 4] }],
  });
  return { el, chart };
};

describe('labels.subLabel', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('draws a line under each category label in its own colour, skipping ones with none', () => {
    const changes = ['−2', '+1', null];
    const { el } = draw((c, i) => (changes[i] ? { text: changes[i]!, color: i === 0 ? '#b42d20' : '#2c6b47' } : null));
    const subs = [...el.querySelectorAll('.facet-axis-sublabel')] as SVGTextElement[];
    expect(subs.map((s) => s.textContent)).toEqual(['−2', '+1']);
    expect(subs[0].getAttribute('fill')).toBe('#b42d20');
    expect(subs[1].getAttribute('fill')).toBe('#2c6b47');
    expect(subs[0].getAttribute('data-fv-path')).toBe('West');
    // Under its label, not on it.
    const label = [...el.querySelectorAll('.facet-axis-label')].find((t) => t.textContent === 'West')!;
    expect(Number(subs[0].getAttribute('y'))).toBeGreaterThan(Number(label.getAttribute('y')));
  });

  it('takes room from the plot, so the line isn\'t cut off', () => {
    const plain = draw();
    const plainBottom = plain.el.querySelector('.facet-axis-label')!.getAttribute('y');
    document.body.innerHTML = '';
    const withSub = draw(() => ({ text: '+1' }));
    const subBottom = withSub.el.querySelector('.facet-axis-label')!.getAttribute('y');
    expect(Number(subBottom)).toBeLessThan(Number(plainBottom));
  });
});
