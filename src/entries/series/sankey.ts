import { SankeySeries } from "../../series/sankey.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerSankeySeries = () => registerBuiltIn(["sankey"], SankeySeries);
registerSankeySeries();
export { SankeySeries };
