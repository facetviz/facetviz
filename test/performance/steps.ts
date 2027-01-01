/**
 * What a reader or an app does to a chart that is already there, one step at
 * a time, for steps.performance.spec.ts to run and time:
 *   ?type=column&points=300&series=4
 */
import { FacetViz, type ChartOptions } from '../../src/index.ts';

/** Work that can be counted, so it is the same on every machine. */
export interface StepCounts {
  /** SVG elements created. */
  elements: number;
  /** Event listeners added. */
  listeners: number;
  /** Texts measured, each forcing a layout. */
  measured: number;
}

export interface StepResult extends StepCounts {
  /** The step's own code, per run. */
  scriptMs: number;
}

declare global {
  interface Window {
    /** Runs a step `times` times, each time up to the paint. */
    runStep(name: string, times: number): Promise<StepResult>;
  }
}

const counts: StepCounts = { elements: 0, listeners: 0, measured: 0 };
const { createElementNS } = Document.prototype;
Document.prototype.createElementNS = function (this: Document, ...args: unknown[]) {
  counts.elements += 1;
  return (createElementNS as (...a: unknown[]) => Element).apply(this, args);
} as typeof createElementNS;
const { addEventListener } = EventTarget.prototype;
EventTarget.prototype.addEventListener = function (this: EventTarget, ...args: Parameters<typeof addEventListener>) {
  if (this instanceof SVGElement) counts.listeners += 1;
  return addEventListener.apply(this, args);
};
const { getComputedTextLength } = SVGTextContentElement.prototype;
SVGTextContentElement.prototype.getComputedTextLength = function (this: SVGTextContentElement) {
  counts.measured += 1;
  return getComputedTextLength.call(this);
};

const params = new URLSearchParams(location.search);
const type = (params.get('type') ?? 'column') as 'column';
const points = Number(params.get('points') ?? 300);
const seriesCount = Number(params.get('series') ?? 4);
const container = document.querySelector<HTMLElement>('#chart')!;
const value = (i: number, s: number) => Math.round(Math.abs(Math.sin(i / 17 + s)) * 90) + 5;

const options = (): ChartOptions => ({
  chart: { type, width: 960, height: 520, reflow: false, boost: false },
  title: { text: 'Title 0' },
  xAxis: { type: 'linear' },
  // Fixed, so a step changes only what it is about.
  yAxis: { min: 0, max: 100, title: { text: 'Value' } },
  series: Array.from({ length: seriesCount }, (_, s) => ({
    name: `Series ${s}`,
    data: Array.from({ length: points }, (_p, i) => [i, value(i, s)] as [number, number]),
    marker: { enabled: true, radius: 2 },
  })),
});

let chart = new FacetViz(container, options());
let n = 0;

const steps: Record<string, () => void> = {
  render: () => {
    chart.destroy();
    chart = new FacetViz(container, options());
  },
  resize: () => chart.setSize(n % 2 ? 960 : 900, n % 2 ? 520 : 500),
  title: () => chart.update({ title: { text: `Title ${n}` } }),
  'add-point': () => chart.addPoint(0, [points + n, value(n, 0)]),
  'toggle-legend': () => {
    container.querySelector('.facet-legend-item')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  },
  // Twenty marks, as the pointer crosses the chart.
  hover: () => {
    const marks = container.querySelectorAll('.facet-a11y-point');
    for (let i = 0; i < 20; i += 1) {
      const mark = marks[(n * 20 + i) % marks.length];
      for (const event of ['mouseenter', 'mouseover', 'mousemove', 'mouseout', 'mouseleave'])
        mark.dispatchEvent(new MouseEvent(event, { bubbles: !/enter|leave/.test(event), clientX: 300 + i, clientY: 200 }));
    }
  },
};

/** Until the frame that draws the change has been painted. */
const painted = () => new Promise<void>((resolve) => requestAnimationFrame(() => {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => resolve();
  channel.port2.postMessage(undefined);
}));

window.runStep = async (name, times) => {
  await painted();
  Object.assign(counts, { elements: 0, listeners: 0, measured: 0 });
  let scriptMs = 0;
  for (let i = 0; i < times; i += 1) {
    n += 1;
    const start = performance.now();
    steps[name]();
    scriptMs += performance.now() - start;
    await painted();
  }
  return {
    scriptMs: scriptMs / times,
    elements: Math.round(counts.elements / times),
    listeners: Math.round(counts.listeners / times),
    measured: Math.round(counts.measured / times),
  };
};
document.body.dataset.ready = 'true';
