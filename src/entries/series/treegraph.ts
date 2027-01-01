import { TreegraphSeries } from "../../series/treegraph.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerTreegraphSeries = () => registerBuiltIn(["treegraph"], TreegraphSeries);
registerTreegraphSeries();
export { TreegraphSeries };
