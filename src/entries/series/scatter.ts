import { ScatterSeries } from "../../series/scatter.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerScatterSeries = () => registerBuiltIn(["scatter", "jitter"], ScatterSeries);
registerScatterSeries();
export { ScatterSeries };
