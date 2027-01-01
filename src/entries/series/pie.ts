import { PieSeries } from "../../series/pie.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerPieSeries = () => registerBuiltIn(["pie", "donut"], PieSeries);
registerPieSeries();
export { PieSeries };
