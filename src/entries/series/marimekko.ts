import { MarimekkoSeries } from "../../series/marimekko.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerMarimekkoSeries = () => registerBuiltIn(["marimekko"], MarimekkoSeries);
registerMarimekkoSeries();
export { MarimekkoSeries };
