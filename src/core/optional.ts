/**
 * The parts of a chart that only some charts use. Each is its own entry point,
 * which adds it here when imported, so a bundle made from `facetviz/core`
 * holds only those it asks for; `facetviz` has them all.
 */

import type { Rect } from "./axis.js";
import type { FacetViz } from "./chart.js";
import type { ChartOptions, TrellisOptions } from "./options.js";
import type { BaseSeries } from "../series/base.js";

type Layout<Extra extends unknown[] = []> = (chart: FacetViz, area: Rect, series: BaseSeries[], ...extra: Extra) => void;

export interface OptionalParts {
  "layouts/polar": Layout;
  "layouts/small-multiples": (chart: FacetViz, area: Rect, trellis: TrellisOptions) => void;
  "layouts/panes": Layout<[paneIds: number[]]>;
  "layouts/nested": Layout<[dimensions: string[]]>;
  "series/radar": Layout;
  "series/marimekko": Layout;
  "series/column": Layout;
  "data-table": (chart: FacetViz) => { refresh(): void; destroy(): void };
  validation: (options: ChartOptions) => void;
}

const parts: Partial<OptionalParts> = {};

export function addPart<K extends keyof OptionalParts>(name: K, part: OptionalParts[K]): void {
  parts[name] = part;
}

/** A part, if it was imported. */
export const partIfAny = <K extends keyof OptionalParts>(name: K): OptionalParts[K] | undefined => parts[name] as OptionalParts[K] | undefined;

/** A part, which `option` asks for. */
export function part<K extends keyof OptionalParts>(name: K, option: string): OptionalParts[K] {
  const found = parts[name];
  if (!found) throw new Error(`FacetViz: ${option} needs \`import "facetviz/${name}"\` beside "facetviz/core".`);
  return found as OptionalParts[K];
}
