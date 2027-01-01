import { BubbleSeries } from "../../series/bubble.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerBubbleSeries = () => registerBuiltIn(["bubble"], BubbleSeries);
registerBubbleSeries();
export { BubbleSeries };
