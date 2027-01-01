import { MarimekkoSeries } from "../../series/marimekko.js";
import { renderMarimekkoPanel } from "../../core/layouts/marimekko.js";
import { addPart } from "../../core/optional.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerMarimekkoSeries = () => registerBuiltIn(["marimekko"], MarimekkoSeries);
registerMarimekkoSeries();
addPart("series/marimekko", renderMarimekkoPanel);
export { MarimekkoSeries };
