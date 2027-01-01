import { addPart } from "../core/optional.js";
import { enforceConfiguredValidation } from "../core/validation.js";
addPart("validation", enforceConfiguredValidation);
export { validateChartOptions, ChartValidationError } from "../core/validation.js";
