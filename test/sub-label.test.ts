import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';

function container(width: number, height: number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
  document.body.appendChild(el);
  return el;
}

const draw = (subLabel?: (c: string, i: number) => import('../src/core/options.js').SubLabel | null) => {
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

  it('takes its own weight and size, and is cut to its slot with the whole text on hover', () => {
    const { el } = draw((c) => (c === 'West' ? { text: 'Two new stores opened in March, one more in June, and a third in August', weight: 'normal', size: 10 } : null));
    const sub = el.querySelector('.facet-axis-sublabel') as SVGTextElement;
    expect(sub.getAttribute('font-weight')).toBe('normal');
    expect(sub.getAttribute('font-size')).toBe('10px');
    expect(sub.firstChild!.textContent!.endsWith('…')).toBe(true);
    expect(sub.querySelector('title')!.textContent).toContain('one more in June, and a third in August');
  });

  it('is a dot where the slot is too narrow, when asked', () => {
    const el = container(300, 300);
    const cats = Array.from({ length: 12 }, (_, i) => `M${i + 1}`);
    new FacetViz(el, {
      chart: { animation: false },
      xAxis: { categories: cats, labels: { subLabel: (c) => (c === 'M3' ? { text: 'Price rise', dotWhenCrowded: true } : null) } },
      series: [{ type: 'column', name: 'S', data: cats.map((_, i) => i + 1) }],
    });
    const dot = el.querySelector('.facet-axis-sublabel-dot');
    expect(dot?.tagName.toLowerCase()).toBe('circle');
    expect(dot!.getAttribute('data-fv-path')).toBe('M3');
    expect(dot!.querySelector('title')!.textContent).toBe('M3\nPrice rise');
  });

  it('on a bar chart, sits under the label up the side, and widens the side for it', () => {
    const bars = (subLabel?: (c: string) => { text: string } | null) => {
      const el = container(600, 300);
      new FacetViz(el, {
        chart: { animation: false, inverted: true },
        xAxis: { categories: ['West', 'East'], labels: { subLabel } },
        series: [{ type: 'bar', name: 'S', data: [3, 5] }],
      });
      return el;
    };
    const el = bars((c) => (c === 'West' ? { text: 'Led by Priya' } : null));
    const sub = el.querySelector('.facet-axis-sublabel') as SVGTextElement;
    expect(sub.textContent).toBe('Led by Priya');
    const label = [...el.querySelectorAll('.facet-axis-label')].find((t) => t.textContent === 'West')!;
    expect(Number(sub.getAttribute('y'))).toBeGreaterThan(Number(label.getAttribute('y')));
    expect(sub.getAttribute('x')).toBe(label.getAttribute('x'));
  });
});

describe('labels.subLabel lines', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const lined = (text: string, align?: 'left' | 'center' | 'right') => {
    const el = container(700, 320);
    new FacetViz(el, {
      chart: { animation: false },
      xAxis: { categories: ['West', 'East'], labels: { subLabel: (c) => (c === 'West' ? { text, weight: 'normal', ...(align ? { align } : {}) } : null) } },
      series: [{ type: 'column', name: 'S', data: [3, 5] }],
    });
    return el;
  };

  it('draws a line break as a new line under the first, and takes room for both', () => {
    const one = lined('Led by Priya');
    const oneBottom = Number(one.querySelector('.facet-axis-label')!.getAttribute('y'));
    document.body.innerHTML = '';
    const two = lined('This is a description\noption');
    const subs = [...two.querySelectorAll('.facet-axis-sublabel')];
    expect(subs.map((s) => s.textContent)).toEqual(['This is a description', 'option']);
    expect(Number(subs[1].getAttribute('y'))).toBeGreaterThan(Number(subs[0].getAttribute('y')));
    // The plot gives up another line for it.
    expect(Number(two.querySelector('.facet-axis-label')!.getAttribute('y'))).toBeLessThan(oneBottom);
  });

  it('lines its lines up as align says', () => {
    const left = lined('This is a description\noption', 'left');
    const [a, b] = [...left.querySelectorAll('.facet-axis-sublabel')];
    expect(a.getAttribute('text-anchor')).toBe('start');
    expect(a.getAttribute('x')).toBe(b.getAttribute('x'));
    document.body.innerHTML = '';
    const centred = lined('This is a description\noption');
    const [c, d] = [...centred.querySelectorAll('.facet-axis-sublabel')];
    expect(c.getAttribute('text-anchor')).toBe('middle');
    expect(c.getAttribute('x')).toBe(d.getAttribute('x'));
  });
});

describe('labels.subLabel replace', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('draws its lines as the whole label: the first where the label was, in its weight', () => {
    const el = container(700, 320);
    new FacetViz(el, {
      chart: { animation: false },
      xAxis: { categories: ['West', 'East'], labels: { subLabel: (c) => (c === 'East' ? { text: 'East coast\nNew team', replace: true } : null) } },
      series: [{ type: 'column', name: 'S', data: [3, 5] }],
    });
    const own = [...el.querySelectorAll('.facet-axis-label:not(.facet-axis-sublabel)')];
    const west = own.find((t) => t.textContent === 'West')!;
    const eastOwn = own.find((t) => t.getAttribute('data-fv-path') === 'East')!;
    expect(eastOwn.textContent).toBe('');
    const lines = [...el.querySelectorAll('.facet-axis-sublabel[data-fv-path="East"]')];
    expect(lines.map((l) => l.textContent)).toEqual(['East coast', 'New team']);
    expect(lines[0].getAttribute('y')).toBe(west.getAttribute('y'));
    expect(lines[0].getAttribute('font-weight')).not.toBe('600');
  });

  it('makes a line with bigger text taller', async () => {
    const { richText } = await import('../src/index.js');
    const draw = (big: number) => {
      document.body.innerHTML = '';
      const el = container(700, 320);
      new FacetViz(el, {
        chart: { animation: false },
        xAxis: { categories: ['West'], labels: { subLabel: () => ({ text: richText([{ text: 'West\n' }, { text: 'Big', size: big }, { text: '\nlast' }]), replace: true }) } },
        series: [{ type: 'column', name: 'S', data: [3] }],
      });
      const ys = [...el.querySelectorAll('.facet-axis-sublabel')].map((l) => Number(l.getAttribute('y')));
      return ys[2] - ys[1];
    };
    expect(draw(24)).toBeGreaterThan(draw(10));
  });

  it('gives each line its own alignment, and only the first line where the bars are narrow', () => {
    const el = container(700, 320);
    new FacetViz(el, {
      chart: { animation: false },
      xAxis: { categories: ['West', 'East'], labels: { subLabel: (c) => (c === 'East' ? { text: 'East\nleft note\nright', replace: true, aligns: [null, 'left', 'right'] } : null) } },
      series: [{ type: 'column', name: 'S', data: [3, 5] }],
    });
    const [a, b, c] = [...el.querySelectorAll('.facet-axis-sublabel[data-fv-path="East"]')];
    expect([a, b, c].map((l) => l.getAttribute('text-anchor'))).toEqual(['middle', 'start', 'end']);
    document.body.innerHTML = '';
    const narrow = container(260, 320);
    const cats = Array.from({ length: 10 }, (_, i) => `C${i}`);
    new FacetViz(narrow, {
      chart: { animation: false },
      xAxis: { categories: cats, labels: { subLabel: (c) => (c === 'C0' ? { text: 'C0\nlong note', replace: true } : null) } },
      series: [{ type: 'column', name: 'S', data: cats.map((_, i) => i + 1) }],
    });
    const lines = [...narrow.querySelectorAll('.facet-axis-sublabel[data-fv-path="C0"]')];
    expect(lines.length).toBe(1);
    expect(lines[0].querySelector('title')!.textContent).toContain('long note');
  });

  it('keeps its own style apart from the labels\' when asked', () => {
    const el = container(700, 320);
    new FacetViz(el, {
      chart: { animation: false },
      xAxis: { categories: ['West', 'East'], labels: { style: { fontSize: '16px', color: '#ff0000', fontStyle: 'italic' }, subLabel: (c) => (c === 'East' ? { text: 'New team', weight: 'normal', ownStyle: true } : null) } },
      series: [{ type: 'column', name: 'S', data: [3, 5] }],
    });
    const own = [...el.querySelectorAll('.facet-axis-label:not(.facet-axis-sublabel)')].find((t) => t.textContent === 'East')!;
    const sub = el.querySelector('.facet-axis-sublabel')!;
    expect(own.getAttribute('fill')).toBe('#ff0000');
    expect(sub.getAttribute('fill')).not.toBe('#ff0000');
    expect(sub.getAttribute('font-size')).not.toBe('16px');
    expect(sub.getAttribute('font-style')).not.toBe('italic');
  });

  it('up the side, a big label and its lines don\'t overlap', () => {
    const el = container(700, 360);
    new FacetViz(el, {
      chart: { animation: false, inverted: true },
      xAxis: { categories: ['West', 'East'], labels: { style: { fontSize: '40px' }, subLabel: (c) => (c === 'East' ? { text: 'This is a description\noption', size: 20, ownStyle: true, weight: 'normal' } : null) } },
      series: [{ type: 'bar', name: 'S', data: [3, 5] }],
    });
    const own = [...el.querySelectorAll('.facet-axis-label:not(.facet-axis-sublabel)')].find((t) => t.textContent === 'East')!;
    const [a, b] = [...el.querySelectorAll('.facet-axis-sublabel[data-fv-path="East"]')];
    const ly = Number(own.getAttribute('y'));
    // Centres at least half of each one's height apart: label 40px, lines 20px.
    expect(Number(a.getAttribute('y')) - ly).toBeGreaterThanOrEqual(24 + 12);
    expect(Number(b.getAttribute('y')) - Number(a.getAttribute('y'))).toBeGreaterThanOrEqual(24);
  });

  it('up the side, draws the lines that fit and puts the rest on hover', () => {
    const el = container(700, 320);
    const cats = ['A', 'B', 'C'];
    new FacetViz(el, {
      chart: { animation: false, inverted: true },
      xAxis: { categories: cats, labels: { style: { fontSize: '30px' }, subLabel: (c) => (c === 'B' ? { text: 'one\ntwo\nthree\nfour', size: 14, ownStyle: true, dotWhenCrowded: true } : null) } },
      series: [{ type: 'bar', name: 'S', data: [3, 5, 2] }],
    });
    const lines = [...el.querySelectorAll('text.facet-axis-sublabel[data-fv-path="B"]')];
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThan(4);
    expect(lines[0].querySelector('title')!.textContent).toContain('four');
  });

  it('labels.align and verticalAlign place a label (and its lines) in its slot', () => {
    const draw = (inverted: boolean, labels: object) => {
      document.body.innerHTML = '';
      const el = container(700, 360);
      new FacetViz(el, {
        chart: { animation: false, inverted },
        xAxis: { categories: ['West', 'East'], labels: { ...labels, subLabel: (c: string) => (c === 'East' ? { text: 'note', ownStyle: true, weight: 'normal' } : null) } },
        series: [{ type: inverted ? 'bar' : 'column', name: 'S', data: [3, 5] }],
      });
      const own = [...el.querySelectorAll('.facet-axis-label:not(.facet-axis-sublabel)')].find((t) => t.textContent === 'East')!;
      const sub = el.querySelector('.facet-axis-sublabel[data-fv-path="East"]')!;
      return { x: Number(own.getAttribute('x')), y: Number(own.getAttribute('y')), anchor: own.getAttribute('text-anchor'), subAnchor: sub.getAttribute('text-anchor'), subX: Number(sub.getAttribute('x')) };
    };
    const centred = draw(false, {});
    const left = draw(false, { align: 'left' });
    expect(left.anchor).toBe('start');
    expect(left.x).toBeLessThan(centred.x);
    expect(left.subX).toBe(left.x);
    const side = draw(true, {});
    const sideLeft = draw(true, { align: 'left' });
    expect(side.anchor).toBe('end');
    expect(sideLeft.anchor).toBe('start');
    expect(sideLeft.x).toBeLessThan(side.x);
    const top = draw(true, { verticalAlign: 'top' });
    const bottom = draw(true, { verticalAlign: 'bottom' });
    expect(top.y).toBeLessThan(side.y);
    expect(bottom.y).toBeGreaterThan(side.y);
  });

  it('carries a run\'s own size', async () => {
    const { richText, runsOf } = await import('../src/index.js');
    const s = richText([{ text: 'Big', size: 18 }, { text: ' small' }]);
    expect(runsOf(s)[0].size).toBe(18);
  });
});

describe('legend.itemNote', () => {
  it('writes a short note after an item, cut with the whole note on hover', () => {
    document.body.innerHTML = '';
    const el = container(700, 360);
    new FacetViz(el, {
      chart: { animation: false },
      legend: { enabled: true, itemNote: (l) => ({ North: 'Led by Priya', West: 'Two new stores opened in March, one more in June' } as Record<string, string>)[l] },
      series: [{ type: 'pie', name: 'S', data: [{ name: 'North', y: 3 }, { name: 'West', y: 5 }, { name: 'East', y: 2 }] }],
    });
    const notes = [...el.querySelectorAll('.facet-legend-note')] as SVGTextElement[];
    expect(notes.map((n) => n.firstChild!.textContent)).toEqual(['Led by Priya', 'Two new stores opened in Ma…']);
    expect(notes[1].querySelector('title')!.textContent).toBe('Two new stores opened in March, one more in June');
    expect(notes[0].closest('.facet-legend-item')!.getAttribute('data-fv-path')).toBe('North');
  });
});
