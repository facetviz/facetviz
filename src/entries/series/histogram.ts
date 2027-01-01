import { HistogramSeries } from "../../series/histogram.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerHistogramSeries = () => registerBuiltIn(["histogram"], HistogramSeries);
registerHistogramSeries();
export { HistogramSeries };
