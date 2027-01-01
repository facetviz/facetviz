import { HeatmapSeries } from "../../series/heatmap.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerHeatmapSeries = () => registerBuiltIn(["heatmap"], HeatmapSeries);
registerHeatmapSeries();
export { HeatmapSeries };
