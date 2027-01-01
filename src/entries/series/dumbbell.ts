import { DumbbellSeries } from "../../series/dumbbell.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerDumbbellSeries = () => registerBuiltIn(["dumbbell"], DumbbellSeries);
registerDumbbellSeries();
export { DumbbellSeries };
