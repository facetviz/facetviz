import { RadarSeries } from "../../series/radar.js";
import { renderRadarPanel } from "../../core/layouts/radar.js";
import { addPart } from "../../core/optional.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerRadarSeries = () => registerBuiltIn(["radar"], RadarSeries);
registerRadarSeries();
addPart("series/radar", renderRadarPanel);
export { RadarSeries };
