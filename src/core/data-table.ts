/**
 * A chart's data as an HTML table, for readers who can't use the drawing: the
 * points of a chart drawn on canvas are pixels, which neither the keyboard
 * nor a screen reader reaches. A button, seen only while focused, opens it
 * over the chart.
 */

import type { FacetViz } from "./chart.js";
import { localNumber, withLocale, word } from "./locale.js";
import type { Point } from "./point.js";
import { anchorContainer } from "./tooltip.js";
import { formatDate, formatNumber, parseDate } from "./utils.js";
import type { BaseSeries } from "../series/base.js";

/** Rows shown at once; a canvas chart can have 100,000. */
const PAGE = 100;

interface TableData {
  headers: string[];
  count: number;
  row(i: number): string[];
}

const firstAxis = <T>(axis: T | T[] | undefined): T | undefined => (Array.isArray(axis) ? axis[0] : axis);

/** More than one number, or none: the point's label says it. */
const isPlain = (p: Point) =>
  p.low === undefined && p.high === undefined && !p.box &&
  ["from", "to", "open", "close", "start", "end", "value"].every((k) => (p.options as Record<string, unknown>)[k] === undefined);

export function chartData(chart: FacetViz): TableData {
  const series = chart.series.filter((s) => s.visible && s.points.length);
  const all = series.flatMap((s) => s.points.map((p) => [s, p] as const));
  if (!all.every(([, p]) => isPlain(p)))
    return { headers: [word("dataPoint")], count: all.length, row: (i) => [chart.pointAccessibilityLabel(...all[i])] };

  const xAxis = firstAxis(chart.options.xAxis);
  const dated = xAxis?.type === "datetime";
  const times = dated && all.some(([, p]) => {
    const d = parseDate(p.x);
    return d.getHours() + d.getMinutes() > 0;
  });
  const x = (p: Point) => p.name ?? (dated ? formatDate(p.x, times ? "%Y-%m-%d %H:%M" : "%Y-%m-%d") : localNumber(p.x));
  const y = (s: BaseSeries, p?: Point) => {
    const tip = { ...chart.options.tooltip, ...s.options.tooltip };
    return formatNumber(p?.y, { decimals: tip.valueDecimals, prefix: tip.valuePrefix, suffix: tip.valueSuffix });
  };
  const numeric = all.every(([, p]) => typeof p.x === "number" && p.name === undefined);
  const xHeader = xAxis?.title?.text ?? (numeric && !dated ? "x" : word("category"));

  // A row for each x and a column for each series, unless a series has
  // several points at one x, as a scatter plot does.
  const key = (p: Point) => p.name ?? p.x;
  const bySeries = series.map((s) => new Map(s.points.map((p) => [key(p), p])));
  if (bySeries.every((points, i) => points.size === series[i].points.length)) {
    const seen = new Set<string | number>();
    const firsts = all.map(([, p]) => p).filter((p) => !seen.has(key(p)) && seen.add(key(p)));
    if (numeric) firsts.sort((a, b) => (a.x as number) - (b.x as number));
    return {
      headers: [xHeader, ...series.map((s) => s.name)],
      count: firsts.length,
      row: (i) => [x(firsts[i]), ...series.map((s, k) => y(s, bySeries[k].get(key(firsts[i]))))],
    };
  }
  const sized = all.some(([, p]) => p.options.z !== undefined);
  return {
    headers: [word("series"), xHeader, firstAxis(chart.options.yAxis)?.title?.text ?? "y", ...(sized ? ["z"] : [])],
    count: all.length,
    row: (i) => {
      const [s, p] = all[i];
      return [s.name, x(p), y(s, p), ...(sized ? [localNumber(p.options.z ?? "")] : [])];
    },
  };
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.addEventListener("click", onClick);
  return el;
}

const HIDDEN = "position:absolute;top:0;left:0;width:1px;height:1px;margin:0;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
const SHOWN = "position:absolute;top:4px;left:4px;z-index:11;font:13px sans-serif;padding:4px 8px";

export class DataTable {
  private opener: HTMLButtonElement;
  private panel?: HTMLElement;
  private page = 0;
  private release: () => void;

  constructor(private chart: FacetViz) {
    this.release = anchorContainer(chart.container);
    this.opener = button("", () => this.open());
    this.opener.className = "facet-data-table-button";
    this.opener.style.cssText = HIDDEN;
    this.opener.addEventListener("focus", () => { this.opener.style.cssText = SHOWN; });
    this.opener.addEventListener("blur", () => { this.opener.style.cssText = HIDDEN; });
    chart.container.append(this.opener);
    this.refresh();
  }

  /** The chart was drawn again. */
  refresh(): void {
    withLocale(this.chart.options.locale, () => {
      this.opener.textContent = word("showData");
      this.opener.setAttribute("aria-expanded", String(!!this.panel));
      if (this.panel) this.fill();
    });
  }

  private open(): void {
    const panel = (this.panel = document.createElement("div"));
    panel.className = "facet-data-table";
    panel.tabIndex = -1;
    panel.setAttribute("role", "region");
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.close();
    });
    this.page = 0;
    this.chart.container.append(panel);
    this.refresh();
    panel.focus({ preventScroll: true });
  }

  private close(): void {
    this.panel?.remove();
    this.panel = undefined;
    this.refresh();
    this.opener.focus({ preventScroll: true });
  }

  private fill(): void {
    const { chart } = this;
    const panel = this.panel!;
    const { theme } = chart;
    const data = chartData(chart);
    const pages = Math.max(1, Math.ceil(data.count / PAGE));
    this.page = Math.min(this.page, pages - 1);
    const name = chart.renderer.root.getAttribute("aria-label") ?? "";
    panel.style.cssText = `position:absolute;inset:0;z-index:12;overflow:auto;box-sizing:border-box;padding:8px;font:13px sans-serif;background:${theme.backgroundColor};color:${theme.tooltip.color}`;
    panel.setAttribute("aria-label", word("dataOf", { chart: name }));

    const table = document.createElement("table");
    table.style.cssText = "border-collapse:collapse;margin-top:8px;font:inherit;color:inherit";
    const caption = table.createCaption();
    caption.textContent = name;
    caption.style.cssText = "text-align:left;font-weight:bold;padding:4px 0";
    const cell = (row: HTMLTableRowElement, text: string, scope?: string) => {
      const el = document.createElement(scope ? "th" : "td");
      if (scope) el.setAttribute("scope", scope);
      el.textContent = text;
      el.style.cssText = `text-align:left;padding:3px 12px 3px 0;border-bottom:1px solid ${theme.tooltip.borderColor}`;
      row.append(el);
    };
    const head = table.createTHead().insertRow();
    for (const header of data.headers) cell(head, header, "col");
    const body = table.createTBody();
    for (let i = this.page * PAGE; i < Math.min(data.count, (this.page + 1) * PAGE); i++) {
      const row = body.insertRow();
      data.row(i).forEach((text, k) => cell(row, text, k === 0 && data.headers.length > 1 ? "row" : undefined));
    }

    let bar = panel.firstElementChild as HTMLElement | null;
    if (!bar) {
      bar = document.createElement("div");
      bar.style.cssText = "display:flex;gap:8px;align-items:center";
      const status = document.createElement("span");
      status.setAttribute("role", "status");
      const turn = (by: number) => () => {
        this.page += by;
        this.refresh();
      };
      bar.append(button("", () => this.close()), button("", turn(-1)), button("", turn(1)), status);
      panel.append(bar);
    }
    const [close, previous, next, status] = bar.children as unknown as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    close.textContent = word("close");
    previous.textContent = word("previousPage");
    next.textContent = word("nextPage");
    status.textContent = `${word("page")} ${this.page + 1} ${word("of")} ${pages}`;
    for (const el of [previous, next, status]) el.hidden = pages < 2;
    // Not `disabled`, which would drop the focus of the one just pressed.
    const end = (el: HTMLElement, at: boolean) => {
      el.setAttribute("aria-disabled", String(at));
      el.style.opacity = at ? "0.5" : "1";
      el.style.pointerEvents = at ? "none" : "";
    };
    end(previous, this.page === 0);
    end(next, this.page === pages - 1);
    // The bar isn't touched: taken out and put back, it would lose the focus.
    bar.nextElementSibling?.remove();
    panel.append(table);
  }

  destroy(): void {
    this.opener.remove();
    this.panel?.remove();
    this.release();
  }
}
