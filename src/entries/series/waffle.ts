import { WaffleSeries } from "../../series/waffle.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerWaffleSeries = () => registerBuiltIn(["waffle"], WaffleSeries);
registerWaffleSeries();
export { WaffleSeries };
