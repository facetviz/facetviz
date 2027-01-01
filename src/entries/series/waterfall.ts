import { WaterfallSeries } from "../../series/waterfall.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerWaterfallSeries = () => registerBuiltIn(["waterfall"], WaterfallSeries);
registerWaterfallSeries();
export { WaterfallSeries };
