import { beforeEach, describe, expect, it } from 'vitest';
import { FacetViz, type ChartOptions } from '../src/index.js';

const DAY = 86_400_000;
let el: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = '<div id="c"></div>';
  el = document.getElementById('c')!;
});
const draw = (options: ChartOptions) => new FacetViz(el, { ...options, chart: { width: 600, height: 400, animation: false, ...options.chart } });

describe('histogram', () => {
  const data = Array.from({ length: 64 }, (_, i) => ((i * 17) % 31) + ((i * 7) % 9) / 10);

  it.each([false, true])('keeps its outer bars inside the plot (inverted: %s)', (inverted) => {
    draw({ chart: { type: 'histogram', inverted }, series: [{ bins: 8, data }] } as ChartOptions);
    // The value axis's grid lines span the plot along the other axis.
    const [at, size, side] = inverted ? ['y', 'height', 'y'] : ['x', 'width', 'x'];
    const grid = [...el.querySelectorAll('line')].filter((line) => line.getAttribute(`${side}1`) !== line.getAttribute(`${side}2`));
    const ends = grid.flatMap((line) => [1, 2].map((n) => Number(line.getAttribute(`${side}${n}`))));
    const [start, end] = [Math.min(...ends), Math.max(...ends)];
    const bars = [...el.querySelectorAll('.facet-histogram rect')];
    expect(bars).toHaveLength(8);
    for (const bar of bars) {
      const from = Number(bar.getAttribute(at));
      expect(from).toBeGreaterThanOrEqual(start);
      expect(from + Number(bar.getAttribute(size))).toBeLessThanOrEqual(end);
    }
  });

  it('ends its axis at xAxis.max', () => {
    draw({ chart: { type: 'histogram' }, xAxis: { max: 31 }, series: [{ bins: 8, data }] } as ChartOptions);
    const labels = [...el.querySelectorAll('text')].map((text) => text.textContent);
    expect(labels).toContain('31');
    expect(labels).not.toContain('40');
    const last = [...el.querySelectorAll('.facet-histogram rect')].at(-1)!;
    const end = Math.max(...[...el.querySelectorAll('line')].map((line) => Number(line.getAttribute('x2'))));
    const right = Number(last.getAttribute('x')) + Number(last.getAttribute('width'));
    expect(right).toBeLessThanOrEqual(end);
    expect(right).toBeGreaterThan(end - 20);
  });
});

describe('gantt axis', () => {
  const axis = (tasks: { name: string; start: number; end: number }[]) => {
    el.innerHTML = '';
    draw({ chart: { type: 'gantt' }, series: [{ data: tasks }] } as ChartOptions);
    const group = el.querySelector('.facet-gantt')!;
    const bar = group.querySelector('rect')!;
    // The one bar spans the whole axis: read each tick's value from its place.
    const [x, width] = [Number(bar.getAttribute('x')), Number(bar.getAttribute('width'))];
    const { start, end } = tasks[0];
    const at = [...group.querySelectorAll('line')].slice(1).map((line) => start + ((Number(line.getAttribute('x1')) - x) / width) * (end - start));
    const labels = [...group.querySelectorAll('text')].slice(1).map((text) => text.textContent);
    return { at, labels };
  };

  it('has its ticks at the start of the day each one names', () => {
    const start = new Date(2026, 0, 1, 9).getTime();
    const { at, labels } = axis([{ name: 'All', start, end: start + 44 * DAY }]);
    expect(labels.length).toBeGreaterThan(3);
    at.forEach((time, i) => {
      // To the nearest minute: places are rounded.
      const date = new Date(Math.round(time / 60_000) * 60_000);
      expect([date.getHours(), date.getMinutes()]).toEqual([0, 0]);
      expect(labels[i]).toBe(date.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }));
    });
  });

  it('names hours on a short plan and years on a long one', () => {
    const start = new Date(2026, 0, 1).getTime();
    expect(axis([{ name: 'All', start, end: start + DAY / 2 }]).labels).toContain('06:00');
    expect(axis([{ name: 'All', start, end: start + 4 * 365 * DAY }]).labels).toEqual(['2026', '2027', '2028', '2029']);
  });

  it('has round numbers for plain numbers', () => {
    expect(axis([{ name: 'All', start: 3, end: 47 }]).labels).toEqual(['10', '20', '30', '40']);
    expect(axis([{ name: 'All', start: 0, end: 1 }]).labels).toEqual(['0', '0.2', '0.4', '0.6', '0.8', '1']);
  });
});
