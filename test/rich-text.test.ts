import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz, plainText, richSlice, richText, runsOf } from '../src/index.js';

function container(width: number, height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

describe('rich text', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('round-trips runs; one plain run is plain text; markers in text are dropped', () => {
    const s = richText([{ text: 'Profit ' }, { text: '▼ −1.2M', bold: true, color: '#b42d20', opacity: 0.8 }]);
    expect(runsOf(s)).toEqual([{ text: 'Profit ' }, { text: '▼ −1.2M', bold: true, color: '#b42d20', opacity: 0.8 }]);
    expect(plainText(s)).toBe('Profit ▼ −1.2M');
    expect(richText([{ text: 'plain' }])).toBe('plain');
    expect(plainText(richText([{ text: 'ab', bold: true }]))).toBe('ab');
  });

  it('cuts by words, keeping each run\'s style', () => {
    const s = richText([{ text: 'Led by ' }, { text: 'Karan Mehta', bold: true }]);
    const cut = richSlice(s, 9);
    expect(plainText(cut)).toBe('Led by Ka…');
    expect(runsOf(cut)[1]).toEqual({ text: 'Ka…', bold: true });
    expect(richSlice(s, 40)).toBe(s);
  });

  it('draws a data label in pieces, a tspan each in its style', () => {
    const el = container(600, 300);
    new FacetViz(el, {
      chart: { animation: false },
      xAxis: { categories: ['A', 'B'] },
      series: [{ type: 'column', name: 'S', data: [3, -2], dataLabels: { enabled: true, formatter: (c) => richText([{ text: `${c.y} ` }, { text: Number(c.y) < 0 ? '▼' : '▲', bold: true, color: Number(c.y) < 0 ? '#b42d20' : '#2c6b47' }]) } }],
    });
    const spans = [...el.querySelectorAll('tspan')];
    const down = spans.find((t) => t.textContent === '▼')!;
    expect(down.getAttribute('fill')).toBe('#b42d20');
    expect(down.getAttribute('font-weight')).toBe('700');
    expect(down.parentElement!.textContent).toBe('-2 ▼');
  });

  it('draws a description line in pieces', () => {
    const el = container(600, 300);
    new FacetViz(el, {
      chart: { animation: false },
      xAxis: { categories: ['West', 'East'], labels: { subLabel: (c) => (c === 'West' ? { text: richText([{ text: 'Profit ' }, { text: '▲ 6.2M', color: '#2c6b47' }]), weight: 'normal' } : null) } },
      series: [{ type: 'column', name: 'S', data: [3, 5] }],
    });
    const sub = el.querySelector('.facet-axis-sublabel')!;
    expect(sub.textContent).toBe('Profit ▲ 6.2M');
    expect([...sub.querySelectorAll('tspan')].map((t) => t.getAttribute('fill'))).toEqual([null, '#2c6b47']);
  });
});
