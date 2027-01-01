import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

let el: HTMLElement;
beforeEach(() => {
  el = document.createElement('div');
  document.body.replaceChildren(el);
});
const draw = (options: ChartOptions) => new FacetViz(el, {
  title: { text: 'Sales' },
  accessibility: { dataTable: true },
  ...options,
  chart: { type: 'line', width: 600, height: 400, animation: false, ...options.chart },
});
const opener = () => el.querySelector<HTMLButtonElement>('.facet-data-table-button');
const panel = () => el.querySelector<HTMLElement>('.facet-data-table');
const rows = () => [...panel()!.querySelectorAll('tr')].map((r) => [...r.children].map((c) => c.textContent));
const press = (name: string) => [...panel()!.querySelectorAll('button')].find((b) => b.textContent === name)!.click();

describe('data table', () => {
  it('has a row for each x and a column for each series', () => {
    draw({
      xAxis: { categories: ['Jan', 'Feb', 'Mar'], title: { text: 'Month' } },
      tooltip: { valuePrefix: '$' },
      series: [{ name: 'North', data: [5, null, 3] }, { name: 'South', data: [1, 2], tooltip: { valuePrefix: '€' } }],
    });
    expect(panel()).toBeNull();
    opener()!.click();
    expect(rows()).toEqual([['Month', 'North', 'South'], ['Jan', '$5', '€1'], ['Feb', '', '€2'], ['Mar', '$3', '']]);
    expect(panel()!.getAttribute('aria-label')).toBe('Data of Sales');
    expect(panel()!.querySelector('caption')!.textContent).toBe('Sales');
    expect([...panel()!.querySelectorAll('th')].map((h) => h.getAttribute('scope'))).toEqual(['col', 'col', 'col', 'row', 'row', 'row']);
  });

  it('lists the points of a series that has several at one x', () => {
    draw({ chart: { type: 'scatter' }, series: [{ name: 'A', data: [[1, 2], [1, 3]] }, { name: 'B', data: [[0.5, 4]] }] });
    opener()!.click();
    expect(rows()).toEqual([['Series', 'x', 'y'], ['A', '1', '2'], ['A', '1', '3'], ['B', '0.5', '4']]);
  });

  it('puts numbers in order, and writes dates as dates', () => {
    draw({ series: [{ name: 'A', data: [[3, 1], [1, 2]] }, { name: 'B', data: [[2, 9]] }] });
    opener()!.click();
    expect(rows().slice(1).map((r) => r[0])).toEqual(['1', '2', '3']);
    draw({ xAxis: { type: 'datetime' }, series: [{ name: 'A', data: [['2027-01-31', 1], ['2027-02-28', 2]] }] });
    [...el.querySelectorAll<HTMLButtonElement>('.facet-data-table-button')].at(-1)!.click();
    const last = [...el.querySelectorAll('.facet-data-table')].at(-1)!;
    expect([...last.querySelectorAll('tbody th')].map((h) => h.textContent)).toEqual(['2027-01-31', '2027-02-28']);
  });

  it('describes points that are more than one number', () => {
    draw({ chart: { type: 'columnrange' }, series: [{ name: 'Range', data: [['A', 1, 5]] }] });
    opener()!.click();
    expect(rows()).toEqual([['Data point'], ['Range, A: low 1, high 5']]);
  });

  it('opens, turns pages and closes from the keyboard', () => {
    draw({ series: [{ name: 'A', data: Array.from({ length: 250 }, (_, i) => i) }] });
    opener()!.focus();
    opener()!.click();
    expect(document.activeElement).toBe(panel());
    expect(opener()!.getAttribute('aria-expanded')).toBe('true');
    const status = () => panel()!.querySelector('[role=status]')!.textContent;
    expect([status(), rows().length]).toEqual(['Page 1 of 3', 101]);
    const bar = panel()!.firstElementChild!;
    const taken: Node[] = [];
    const watch = new MutationObserver((changes) => taken.push(...changes.flatMap((c) => [...c.removedNodes])));
    watch.observe(panel()!, { childList: true });
    press('Next');
    press('Next');
    expect(taken.concat(watch.takeRecords().flatMap((c) => [...c.removedNodes]))).not.toContain(bar);
    expect([status(), rows().length, rows()[1][0]]).toEqual(['Page 3 of 3', 51, '200']);
    press('Next');
    expect(status()).toBe('Page 3 of 3');
    panel()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(opener());
    expect(opener()!.getAttribute('aria-expanded')).toBe('false');
  });

  it('follows the chart while open, and goes with it', () => {
    const chart = draw({ series: [{ name: 'A', data: [1] }, { name: 'B', data: [2] }] });
    opener()!.click();
    chart.addPoint(0, 7);
    expect(rows().at(-1)).toEqual(['1', '7', '']);
    el.querySelectorAll('.facet-legend-item')[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(rows()[0]).toEqual(['x', 'A']);
    chart.update({ accessibility: { dataTable: false } });
    expect(opener()).toBeNull();
    chart.update({ accessibility: { dataTable: true } });
    chart.destroy();
    expect(el.children).toHaveLength(0);
  });

  it('is offered only where asked for, when the chart is not on canvas', () => {
    draw({ accessibility: {}, series: [{ data: [1] }] });
    expect(opener()).toBeNull();
    draw({ accessibility: { enabled: false, dataTable: true }, series: [{ data: [1] }] });
    expect(opener()).toBeNull();
  });
});
