import { MapSeries } from "../../series/map.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerMapSeries = () => registerBuiltIn(["map"], MapSeries);
registerMapSeries();
export { MapSeries };
