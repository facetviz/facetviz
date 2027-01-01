import { beforeEach, describe, expect, it } from 'vitest';
import { FacetTable, type FacetTableOptions } from '../src/index.js';

describe('focus in a table that is drawn again', () => {
  let el: HTMLElement;
  const rows = [3, 1, 2, 5, 4].map((n) => ({ n, name: `Row ${n}` }));
  const table = (options: Partial<FacetTableOptions> = {}) => new FacetTable(el, {
    columns: [{ key: 'n', header: 'N', sortable: true, resizable: true }, { key: 'name', filterable: true }],
    rows,
    ...options,
  } as FacetTableOptions);
  const find = (selector: string, text?: string) =>
    [...el.querySelectorAll<HTMLElement>(selector)].find((e) => text === undefined || e.textContent === text)!;
  const active = () => document.activeElement as HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '<button id="other"></button><div id="c"></div>';
    el = document.getElementById('c')!;
  });

  it.each(['.facet-table-sort-button', '.facet-table-filter-button', '.facet-table-resize-handle', '.facet-table-page-size-select'])('stays on %s', (selector) => {
    const t = table({ pagination: { pageSize: 2 } });
    const before = find(selector);
    before.focus();
    t.update({ rows: [...rows] });
    expect(active()).not.toBe(before);
    expect(active()).toBe(find(selector));
  });

  it('goes from a filter that is applied to the button of its panel', () => {
    table();
    find('.facet-table-filter-button').click();
    const input = find('.facet-table-filter-input') as HTMLInputElement;
    input.value = '3';
    find('form.facet-table-filter-panel, .facet-table-filter form').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(el.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(active()).toBe(find('.facet-table-filter-button'));
  });

  it('follows a row to its new place', () => {
    const t = table({ onRowClick: () => t.sortBy('n') });
    find('tbody tr').focus();
    active().click();
    expect(active()).toBe(el.querySelectorAll('tbody tr')[2]);
  });

  it('goes to a button that can be used at the first and last page', () => {
    const pages = (showPageNumbers: boolean) => table({ pagination: { pageSize: 3, showPageNumbers } });
    const press = (text: string) => { find('.facet-table-pagination-button', text).focus(); active().click(); return active().textContent; };
    pages(true);
    expect(press('Next')).toBe('2');
    expect(press('Previous')).toBe('1');
    pages(false);
    expect(press('Next')).toBe('First');
  });

  it('is not taken from elsewhere', () => {
    const t = table();
    document.getElementById('other')!.focus();
    t.sortBy('n');
    expect(active().id).toBe('other');
  });
});
