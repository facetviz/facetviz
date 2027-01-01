import { LineSeries } from "../../series/line.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerLineSeries = () => registerBuiltIn(["line", "spline", "step"], LineSeries);
registerLineSeries();
export { LineSeries };
