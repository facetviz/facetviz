import { CandlestickSeries } from "../../series/candlestick.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerCandlestickSeries = () => registerBuiltIn(["candlestick"], CandlestickSeries);
registerCandlestickSeries();
export { CandlestickSeries };
