import { RadialBarSeries } from "../../series/radialbar.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerRadialBarSeries = () => registerBuiltIn(["radialbar"], RadialBarSeries);
registerRadialBarSeries();
export { RadialBarSeries };
