import { SlopeSeries } from "../../series/slope.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerSlopeSeries = () => registerBuiltIn(["slope"], SlopeSeries);
registerSlopeSeries();
export { SlopeSeries };
