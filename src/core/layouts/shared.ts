/** What several layouts place their panes with. */

import type { Rect } from "../axis.js";
import type { AxisOptions } from "../options.js";

/** Height of the band naming pane columns. */
export const PANE_NAME_HEIGHT = 20;

/** The smallest rectangle holding all of `rects`. */
export function rectAround(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x, y, width: right - x, height: bottom - y };
}

/** Reserved outward distance for a visible Cartesian/nested axis label. */
export const axisLabelOffset = (options: AxisOptions): number => {
  if (options.labels?.enabled === false) return 0;
  const value = options.labels?.offset;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
};
