import { AreaSeries } from "../../series/area.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerAreaSeries = () => registerBuiltIn(["area", "areaspline"], AreaSeries);
registerAreaSeries();
export { AreaSeries };
