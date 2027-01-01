import { TimelineSeries } from "../../series/timeline.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerTimelineSeries = () => registerBuiltIn(["timeline"], TimelineSeries);
registerTimelineSeries();
export { TimelineSeries };
