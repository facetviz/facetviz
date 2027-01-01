import { TreemapSeries } from "../../series/treemap.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerTreemapSeries = () => registerBuiltIn(["treemap"], TreemapSeries);
registerTreemapSeries();
export { TreemapSeries };
