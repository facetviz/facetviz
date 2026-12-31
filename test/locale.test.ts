import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FacetCard, FacetTable, FacetViz, formatDate, formatValue } from '../src/index.js';
import type { ChartOptions } from '../src/core/options.js';
import type { LocaleInput } from '../src/core/locale.js';

let el: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = '';
  el = document.createElement('div');
  Object.defineProperty(el, 'clientWidth', { value: 600 });
  Object.defineProperty(el, 'clientHeight', { value: 400 });
  document.body.appendChild(el);
});

const german: LocaleInput = {
  language: 'de-DE',
  words: { resetZoom: 'Zoom zurücksetzen', back: 'Zurück', noData: 'Keine Daten', rowsPerPage: 'Zeilen pro Seite', target: 'Ziel {value}', moreItems: '{count} weitere' },
};
const draw = (options: Partial<ChartOptions>) =>
  new FacetViz(el, { series: [], ...options, chart: { animation: false, ...options.chart } });
const texts = () => [...el.querySelectorAll('text')].map((t) => t.textContent);

describe('locale', () => {
  it('writes ticks, labels and dates in the language', () => {
    draw({
      locale: 'de-DE',
      xAxis: { type: 'datetime', labels: { format: '{value:%b %B %a %A}' } },
      series: [{ type: 'line', data: [[Date.UTC(2024, 2, 5, 12), 1234.5], [Date.UTC(2024, 4, 7, 12), 1200]], dataLabels: { enabled: true, allowOverlap: true, format: '{y} {y:,.2f} {y:.1s}' } }],
    });
    expect(texts()).toContain('1234,5 1.234,50 1,2k');
    expect(texts().join()).toMatch(/April Mo Montag/);
    expect(texts().join()).toMatch(/Mai/);
  });

  it('takes each part on its own, over the language', () => {
    draw({ locale: { language: 'de-DE', thousands: ' ', units: ['Tsd', 'Mio', 'Mrd', 'Bio'] }, series: [{ type: 'column', data: [2500000.5], dataLabels: { enabled: true, format: '{y:,.1f} {y:.1s}' } }] });
    expect(texts()).toContain('2 500 000,5 2,5Mio');
  });

  it('puts plain numbers on the value axis and in tooltips in the locale', () => {
    draw({ locale: { decimal: ',' }, series: [{ type: 'column', name: 'S', data: [0.5, 1.5] }] });
    expect(texts()).toContain('0,5');
    el.querySelectorAll('.facet-point')[1].dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    expect(el.querySelector('.facet-tooltip')!.textContent).toContain('1,5');
  });

  it("uses your words for the library's own", () => {
    const chart = draw({
      locale: german,
      drilldown: { series: [{ id: 'd', type: 'column', data: [1] }] },
      series: [{ type: 'column', data: [{ y: 1, drilldown: 'd' }] }],
    });
    el.querySelector('.facet-point')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(texts().join()).toContain('← Zurück');
    chart.drillUp();
    expect(texts().join()).not.toContain('Zurück');
  });

  it('reads screen reader text in the locale', () => {
    draw({
      locale: { decimal: ',', words: { rangeDescription: 'von {low} bis {high}', chartDescription: '{count} Reihe' } },
      series: [{ type: 'columnrange', name: 'T', data: [{ x: 'A', low: 1.5, high: 2.5 }] }],
    });
    expect(el.querySelector('svg')!.getAttribute('aria-label')).toBe('1 Reihe');
    expect(el.querySelector('.facet-a11y-point')!.getAttribute('aria-label')).toBe('T, A: von 1,5 bis 2,5');
  });

  it('stays with its own chart: later charts and helpers are English', () => {
    draw({ locale: 'de-DE', series: [{ type: 'column', data: [1.5] }] });
    expect(formatValue(1234.5, ',.1f')).toBe('1,234.5');
    expect(formatDate('2024-03-05', '%B')).toBe('March');
    el.innerHTML = '';
    draw({ series: [{ type: 'column', data: [1.5], dataLabels: { enabled: true } }] });
    expect(texts()).toContain('1.5');
  });

  it("gives a formatter's own formatValue() the chart's locale, and survives one that throws", () => {
    draw({ locale: 'de-DE', series: [{ type: 'column', data: [1.5], dataLabels: { enabled: true, formatter: (c) => formatValue(c.y!, '.2f') } }] });
    expect(texts()).toContain('1,50');
    expect(() => draw({ locale: 'de-DE', series: [{ type: 'column', data: [1], dataLabels: { enabled: true, formatter: () => { throw new Error('no'); } } }] })).toThrow('no');
    expect(formatValue(1.5, '.1f')).toBe('1.5');
  });

  it('can be changed and cleared with update()', () => {
    const chart = draw({ locale: 'de-DE', series: [{ type: 'column', data: [1.5], dataLabels: { enabled: true } }] });
    chart.update({ locale: null });
    expect(texts()).toContain('1.5');
    chart.update({ locale: 'fr-FR' });
    expect(texts()).toContain('1,5');
  });

  it('warns about a language that is none, and stays English', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    draw({ locale: 'not a tag', series: [{ type: 'column', data: [1.5], dataLabels: { enabled: true } }] });
    expect(texts()).toContain('1.5');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('reaches a table, its paging and the charts in its cells', () => {
    const table = new FacetTable(el, {
      locale: german,
      columns: [{ key: 'v' }, { key: 'w', format: '{value:,.1f}' }, { key: 'c', chart: {} }],
      rows: Array.from({ length: 30 }, () => ({ v: 1.5, w: 1234.5, c: [1, 2] })),
      pagination: true,
    });
    const cells = [...el.querySelectorAll('tbody tr')][0].querySelectorAll('td, th');
    expect(cells[0].textContent).toBe('1,5');
    expect(cells[1].textContent).toBe('1.234,5');
    expect(el.textContent).toContain('Zeilen pro Seite');
    expect(table.charts[0].options.locale).toEqual(german);
    table.update({ rows: [] });
    expect(el.textContent).toContain('Keine Daten');
  });

  it('reaches a card and its chart', () => {
    new FacetCard(el, { locale: german, value: 1234.5, format: ',.1f', progress: { value: 1, target: 2.5 }, chart: { chart: { autoCompact: false }, series: [{ type: 'column', data: [1.5], dataLabels: { enabled: true } }] } });
    expect(el.textContent).toContain('1.234,5');
    expect(el.textContent).toContain('Ziel 2,5');
    expect(texts()).toContain('1,5');
  });
});
