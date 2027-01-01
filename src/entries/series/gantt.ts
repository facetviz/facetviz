import { GanttSeries } from "../../series/gantt.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerGanttSeries = () => registerBuiltIn(["gantt"], GanttSeries);
registerGanttSeries();
export { GanttSeries };
