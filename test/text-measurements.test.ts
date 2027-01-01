import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';

// happy-dom measures no text: stand in for a browser that does, and count.
const proto = SVGTextElement.prototype as unknown as Record<string, unknown>;
const svg = SVGSVGElement.prototype as unknown as Record<string, unknown>;
let el: HTMLElement;
let measured: string[] = [];
let perLetter = 7;

beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
  measured = [];
  perLetter = 7;
  proto.getComputedTextLength = function (this: SVGElement) {
    measured.push(this.textContent ?? '');
    return (this.textContent ?? '').length * perLetter;
  };
  svg.getClientRects = () => [{}];
});
afterEach(() => {
  delete proto.getComputedTextLength;
  delete svg.getClientRects;
});

const draw = () => new FacetViz(el, {
  chart: { type: 'bar', animation: false, width: 600, height: 400 },
  xAxis: { categories: ['Apples', 'Pears'] },
  yAxis: { min: 0, max: 10 },
  series: [{ data: [1, 2] }],
});

describe('text measurements', () => {
  it('are kept for the next render', () => {
    const chart = draw();
    expect(measured).toContain('Apples');
    measured = [];
    chart.update({ title: { text: 'Fruit' } });
    expect(measured.filter((t) => t !== 'Fruit')).toEqual([]);
  });

  it('are made for new text only', () => {
    const chart = draw();
    measured = [];
    chart.update({ xAxis: { categories: ['Apples', 'Oranges'] } });
    expect(measured).toContain('Oranges');
    expect(measured).not.toContain('Apples');
  });

  it('are made again when the chart inherits another font', () => {
    const chart = draw();
    measured = [];
    el.style.fontFamily = 'Georgia';
    el.style.letterSpacing = '2px';
    chart.render();
    expect(measured).toContain('Apples');
  });

  it('are not kept from a chart that was hidden, where a browser measures nothing', () => {
    svg.getClientRects = () => [];
    perLetter = 0;
    const chart = draw();
    svg.getClientRects = () => [{}];
    perLetter = 7;
    measured = [];
    chart.render();
    expect(measured).toContain('Apples');
  });

  it('are forgotten once two renders have not asked for them', () => {
    const chart = draw();
    chart.update({ xAxis: { categories: ['Figs', 'Pears'] } });
    chart.render();
    measured = [];
    chart.update({ xAxis: { categories: ['Apples', 'Pears'] } });
    expect(measured).toContain('Apples');
  });
});
