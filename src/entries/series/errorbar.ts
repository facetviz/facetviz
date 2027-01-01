import { ErrorBarSeries } from "../../series/errorbar.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerErrorBarSeries = () => registerBuiltIn(["errorbar"], ErrorBarSeries);
registerErrorBarSeries();
export { ErrorBarSeries };
