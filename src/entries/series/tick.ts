import { TickSeries } from "../../series/tick.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerTickSeries = () => registerBuiltIn(["tick"], TickSeries);
registerTickSeries();
export { TickSeries };
