import { RadarSeries } from "../../series/radar.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerRadarSeries = () => registerBuiltIn(["radar"], RadarSeries);
registerRadarSeries();
export { RadarSeries };
