import { CalendarSeries } from "../../series/calendar.js";
import { registerBuiltIn } from "../../series/registry.js";
export const registerCalendarSeries = () => registerBuiltIn(["calendar"], CalendarSeries);
registerCalendarSeries();
export { CalendarSeries };
