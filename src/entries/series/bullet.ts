import { BulletSeries } from "../../series/bullet.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerBulletSeries = () => registerBuiltIn(["bullet"], BulletSeries);
registerBulletSeries();
export { BulletSeries };
