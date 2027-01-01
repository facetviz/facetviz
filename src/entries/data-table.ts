import { addPart } from "../core/optional.js";
import { DataTable } from "../core/data-table.js";
addPart("data-table", (chart) => new DataTable(chart));
