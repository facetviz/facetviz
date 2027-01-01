import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as facetviz from '../src/index.js';
import { FacetViz, type ChartOptions } from '../src/index.js';

// The examples page's charts, drawn with the source rather than the built copy.
vi.mock('../docs/lib/facetviz.js', () => facetviz);
// @ts-expect-error plain JavaScript
const { EXAMPLES } = await import('../docs/examples-data.js') as { EXAMPLES: Array<{ title: string; kind?: string; cfg: ChartOptions }> };
const charts = EXAMPLES.filter((e) => !e.kind && e.cfg.series?.length);

/** The chart's markup, whatever the order of attributes and the number in an id. */
function markup(box: Element): string[] {
  const out: string[] = [];
  const ids = new Map<string, string>();
  const tidy = (v: string) => v.replace(/facet-[\w-]*?\d[\w-]*/g, (id) => ids.get(id) ?? (ids.set(id, `id${ids.size}`), ids.get(id)!));
  const walk = (node: Element, depth: number) => {
    const attrs = [...node.attributes]
      .filter((a) => !(a.name === 'style' && !a.value) && a.name !== 'data-fv-chart')
      .map((a) => `${a.name}=${tidy(a.value)}`).sort().join(' ');
    const text = node.localName === 'style' ? '' : [...node.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('|');
    out.push(`${' '.repeat(depth)}${node.localName} ${attrs} "${text}"`);
    for (const child of node.children) walk(child, depth + 1);
  };
  walk(box.querySelector('svg')!, 0);
  return out;
}

const options = (cfg: ChartOptions): ChartOptions => ({
  ...cfg,
  // Thirty thousand marks are too many for a DOM in Node.
  series: cfg.series.map((s) => (s.data && s.data.length > 2_000 ? { ...s, data: s.data.slice(0, 300) } : s)),
  chart: { ...cfg.chart, animation: false, width: 640, height: 420 },
});
function draw(cfg: ChartOptions): { box: HTMLElement; chart: FacetViz } {
  const box = document.createElement('div');
  document.body.append(box);
  return { box, chart: new FacetViz(box, cfg) };
}

beforeEach(() => document.body.replaceChildren());

describe('a chart drawn again looks as a new one does', () => {
  it.each(charts.map((e, i) => [`${i} ${e.title}`, e.cfg] as const))('%s', (_name, cfg) => {
    const first = options(cfg);
    const { box, chart } = draw(first);

    chart.update({ title: { text: 'Another title' } });
    const titled = { ...first, title: { ...first.title, text: 'Another title' } };
    expect(markup(box)).toEqual(markup(draw(titled).box));

    // Fewer points, then all of them again.
    const fewer = first.series.map((s) => ({ ...s, data: s.data?.slice(0, Math.ceil(s.data.length / 2)) }));
    chart.update({ series: fewer });
    expect(markup(box)).toEqual(markup(draw({ ...titled, series: fewer }).box));
    chart.update({ series: first.series });
    expect(markup(box)).toEqual(markup(draw(titled).box));

    chart.setSize(500, 300);
    expect(markup(box)).toEqual(markup(draw({ ...titled, chart: { ...titled.chart, width: 500, height: 300 } }).box));
  });
});
