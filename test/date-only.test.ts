// Strings with no time name a day, not a moment: they show that day in every
// time zone (issue #7). vitest.config.ts runs the tests west of UTC.
import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz } from '../src/index.js';
import { formatDate, formatString } from '../src/core/utils.js';

describe('date-only strings', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it.skipIf(process.env.TZ !== 'America/New_York')('the tests run west of UTC by default', () => {
    expect(new Date(2024, 0, 1).getTimezoneOffset()).toBeGreaterThan(0);
  });

  it('formatDate keeps the day, across leap days and clock changes', () => {
    for (const day of ['2024-01-01', '2024-02-29', '2024-03-10', '2024-11-03', '2025-12-31', '0050-06-01']) {
      expect(formatDate(day, '%Y-%m-%d %H:%M')).toBe(`${day.replace(/^0+/, '')} 00:00`);
    }
    expect(formatString('{x:%a %d %b}', { x: '2024-01-01' })).toBe('Mon 01 Jan');
  });

  it('a month or a year alone keeps its own month and year', () => {
    expect(formatDate('2024-01', '%b %Y')).toBe('Jan 2024');
    expect(formatDate('2024', '%Y')).toBe('2024');
  });

  it('a moment in time is still shown in local time', () => {
    const moment = new Date(2024, 0, 1, 15, 30);
    for (const value of [moment, moment.getTime(), moment.toISOString(), '2024-01-01T15:30']) {
      expect(formatDate(value, '%Y-%m-%d %H:%M')).toBe('2024-01-01 15:30');
    }
    expect(formatDate('not a date', '%Y')).toBe('not a date');
  });

  it('a calendar puts each day in its own weekday row, under its own month', () => {
    const draw = (dates: (string | number)[]) => {
      const el = document.createElement('div');
      Object.defineProperty(el, 'clientWidth', { value: 600 });
      Object.defineProperty(el, 'clientHeight', { value: 300 });
      document.body.appendChild(el);
      new FacetViz(el, {
        chart: { type: 'calendar', width: 600, height: 300, animation: false, reflow: false },
        series: [{ type: 'calendar', data: dates.map((date, i) => ({ date, value: i })) }],
      } as never);
      return {
        cells: [...el.querySelectorAll('.facet-calendar rect.facet-point')].map((r) => [r.getAttribute('x'), r.getAttribute('y')]),
        months: [...el.querySelectorAll(".facet-calendar text[text-anchor='start']")].map((t) => t.textContent),
      };
    };
    const strings = draw(['2024-01-01', '2024-01-07', '2024-02-01']);
    expect(strings.cells).toHaveLength(3);
    expect(strings.months).toEqual(['Jan', 'Feb']);
    expect(strings).toEqual(draw([new Date(2024, 0, 1), new Date(2024, 0, 7), new Date(2024, 1, 1)].map(Number)));
  });
});
