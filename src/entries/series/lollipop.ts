import { LollipopSeries } from "../../series/lollipop.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerLollipopSeries = () => registerBuiltIn(["lollipop"], LollipopSeries);
registerLollipopSeries();
export { LollipopSeries };
