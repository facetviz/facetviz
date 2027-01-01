import { GaugeSeries } from "../../series/gauge.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerGaugeSeries = () => registerBuiltIn(["gauge"], GaugeSeries);
registerGaugeSeries();
export { GaugeSeries };
