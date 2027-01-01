import { SunburstSeries } from "../../series/sunburst.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerSunburstSeries = () => registerBuiltIn(["sunburst"], SunburstSeries);
registerSunburstSeries();
export { SunburstSeries };
