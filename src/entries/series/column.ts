import { ColumnSeries } from "../../series/column.js";
import { renderButterflyPanel } from "../../core/layouts/butterfly.js";
import { addPart } from "../../core/optional.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerColumnSeries = () => registerBuiltIn(["bar", "column", "butterfly"], ColumnSeries);
registerColumnSeries();
addPart("series/column", renderButterflyPanel);
export { ColumnSeries };
