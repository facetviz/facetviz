import { BoxplotSeries, computeBoxStats } from "../../series/boxplot.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerBoxplotSeries = () => registerBuiltIn(["boxplot"], BoxplotSeries);
registerBoxplotSeries();
export { BoxplotSeries, computeBoxStats };
