import { BumpSeries } from "../../series/bump.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerBumpSeries = () => registerBuiltIn(["bump"], BumpSeries);
registerBumpSeries();
export { BumpSeries };
