import { ColumnSeries } from "../../series/column.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerColumnSeries = () => registerBuiltIn(["bar", "column", "butterfly"], ColumnSeries);
registerColumnSeries();
export { ColumnSeries };
