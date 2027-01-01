import { FunnelSeries } from "../../series/funnel.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerFunnelSeries = () => registerBuiltIn(["funnel"], FunnelSeries);
registerFunnelSeries();
export { FunnelSeries };
