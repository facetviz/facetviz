import { RangeSeries } from "../../series/range.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerRangeSeries = () => registerBuiltIn(["arearange", "areasplinerange"], RangeSeries);
registerRangeSeries();
export { RangeSeries };
