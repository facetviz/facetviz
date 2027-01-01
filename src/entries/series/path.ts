import { PathSeries } from "../../series/path.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerPathSeries = () => registerBuiltIn(["path", "polygon"], PathSeries);
registerPathSeries();
export { PathSeries };
