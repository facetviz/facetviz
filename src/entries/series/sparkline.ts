import { SparklineSeries } from "../../series/sparkline.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerSparklineSeries = () => registerBuiltIn(["sparkline"], SparklineSeries);
registerSparklineSeries();
export { SparklineSeries };
