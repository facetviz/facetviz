import { ColumnRangeSeries } from "../../series/columnrange.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerColumnRangeSeries = () => registerBuiltIn(["columnrange"], ColumnRangeSeries);
registerColumnRangeSeries();
export { ColumnRangeSeries };
