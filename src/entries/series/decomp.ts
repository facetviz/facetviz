import { DecompSeries } from "../../series/decomp.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerDecompSeries = () => registerBuiltIn(["decomp"], DecompSeries);
registerDecompSeries();
export { DecompSeries };
