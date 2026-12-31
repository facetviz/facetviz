/**
 * For writing your own chart types: `facetviz/extend`.
 *
 * Experimental. These are the classes the built-in charts are made of, and
 * they may change in any minor release, also after 1.0. Everything else in
 * FacetViz is reached through its options.
 */

export { BaseSeries, orient } from "./series/base.js";
export type {
  CanvasHit,
  LegendEntry,
  SeriesCapabilities,
  SeriesRenderContext,
} from "./series/base.js";
export {
  createSeries,
  isSeriesTypeRegistered,
  registerSeriesType,
  registerSeriesTypes,
} from "./series/registry.js";
export type { SeriesConstructor } from "./series/registry.js";
export type { Point } from "./core/point.js";
export type { Rect } from "./core/axis.js";
export { Renderer } from "./core/renderer.js";
export type { Attrs } from "./core/renderer.js";
export { CategoryScale, LinearScale, LogScale } from "./core/scale.js";
export type {
  CategoryScaleConfig,
  LinearScaleConfig,
  LogScaleConfig,
  Scale,
} from "./core/scale.js";
