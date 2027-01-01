/**
 * Month names, number separators and the library's own words, for one chart,
 * table or card. While it draws (or fills a tooltip), its locale is the one
 * in use here, for every helper that turns a number or date into text; the
 * rest of the time it is the default, so `formatValue()` called on its own is
 * never in the language of the last chart drawn.
 */

const WORDS = {
  // Charts
  back: "Back",
  resetZoom: "Reset zoom",
  /** Legend items that didn't fit. */
  moreItems: "+{count} more",
  maximum: "Maximum",
  upperQuartile: "Upper quartile",
  median: "Median",
  lowerQuartile: "Lower quartile",
  minimum: "Minimum",
  outliers: "Outliers",
  // Charts, for screen readers
  chart: "chart",
  chartDescription: "{type} chart with {count} series",
  boxDescription: "lower whisker {min}, lower quartile {q1}, median {median}, upper quartile {q3}, upper whisker {max}",
  oneOutlier: "{count} outlier",
  manyOutliers: "{count} outliers",
  rangeDescription: "low {low}, high {high}",
  rank: "Rank {rank}",
  flowDescription: "{from} to {to}, weight {weight}",
  candleDescription: "open {open}, high {high}, low {low}, close {close}",
  spanDescription: "start {start}, end {end}",
  unknown: "unknown",
  // The chart's data as a table
  showData: "Show data as a table",
  dataOf: "Data of {chart}",
  close: "Close",
  category: "Category",
  series: "Series",
  dataPoint: "Data point",
  // Tables
  noData: "No data",
  filterPlaceholder: "Filter…",
  applyFilter: "Apply",
  clearFilter: "Clear",
  firstPage: "First",
  previousPage: "Previous",
  nextPage: "Next",
  lastPage: "Last",
  page: "Page",
  of: "of",
  rows: "rows",
  rowsPerPage: "Rows per page",
  // Tables, for screen readers
  pagination: "Table pagination",
  filterColumn: "Filter {column}",
  filterValue: "Filter value for {column}",
  resizeColumn: "Resize {column}",
  cellChart: "{column} for {row}",
  row: "row {number}",
  // Cards
  achieved: "{percent} achieved",
  target: "Target {value}",
  ofTarget: "of {value}",
  ofGoal: "{percent} of goal",
  current: "Current",
  previous: "Previous",
  low: "Low",
  average: "Average",
  high: "High",
  card: "Metric card",
};

/** The library's own words; `{…}` parts are filled in and may move. */
export type LocaleWords = { [K in keyof typeof WORDS]: string };

export interface LocaleOptions {
  /**
   * A language tag such as `'de-DE'`: month and day names and the number
   * separators come from the browser. Anything set below wins over it.
   * @default English
   */
  language?: string;
  /**
   * Between a number's whole and decimal part.
   * @default '.'
   */
  decimal?: string;
  /**
   * Between groups of three digits, where a format asks for them (`,.0f`).
   * @default ','
   */
  thousands?: string;
  /**
   * Short forms of a thousand, million, billion and trillion (`.1s`).
   * @default ['k', 'M', 'B', 'T']
   */
  units?: [string, string, string, string];
  /**
   * January to December, for `%B`.
   * @default English
   */
  months?: string[];
  /**
   * January to December, for `%b`.
   * @default English
   */
  shortMonths?: string[];
  /**
   * Sunday to Saturday, for `%A`.
   * @default English
   */
  days?: string[];
  /**
   * Sunday to Saturday, for `%a`.
   * @default English
   */
  shortDays?: string[];
  /**
   * The library's own words, such as `resetZoom` and `back`; those left out stay English.
   * @default English
   */
  words?: Partial<LocaleWords>;
}

/** A language tag (`'de-DE'`), or each part on its own. */
export type LocaleInput = string | LocaleOptions;

type Locale = Required<LocaleOptions>;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const DEFAULT: Locale = {
  language: "",
  decimal: ".",
  thousands: ",",
  units: ["k", "M", "B", "T"],
  months: MONTHS,
  shortMonths: MONTHS.map((m) => m.slice(0, 3)),
  days: DAYS,
  shortDays: DAYS.map((d) => d.slice(0, 3)),
  words: WORDS,
};

const languages = new Map<string, Partial<Locale>>();

/** What the browser knows of a language. Nothing for one it doesn't take. */
function fromBrowser(language: string): Partial<Locale> {
  let known = languages.get(language);
  if (known) return known;
  try {
    const names = (count: number, date: (i: number) => Date, options: Intl.DateTimeFormatOptions) => {
      const format = new Intl.DateTimeFormat(language, { ...options, calendar: "gregory" });
      return Array.from({ length: count }, (_, i) => format.format(date(i)));
    };
    const month = (i: number) => new Date(2023, i, 1);
    const day = (i: number) => new Date(2023, 0, 1 + i); // 1 January 2023 was a Sunday
    const parts = new Intl.NumberFormat(language, { numberingSystem: "latn" } as Intl.NumberFormatOptions).formatToParts(-1234567.8);
    const part = (type: string, none: string) => parts.find((p) => p.type === type)?.value ?? none;
    known = {
      decimal: part("decimal", "."),
      thousands: part("group", ""),
      months: names(12, month, { month: "long" }),
      shortMonths: names(12, month, { month: "short" }),
      days: names(7, day, { weekday: "long" }),
      shortDays: names(7, day, { weekday: "short" }),
    };
  } catch {
    console.warn(`FacetViz: "${language}" is not a language tag, so the locale stays English.`);
    known = {};
  }
  languages.set(language, known);
  return known;
}

function resolve(input: LocaleInput | undefined): Locale {
  if (!input) return DEFAULT;
  const options = typeof input === "string" ? { language: input } : input;
  const given = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined));
  return {
    ...DEFAULT,
    ...(options.language ? fromBrowser(options.language) : {}),
    ...given,
    words: { ...WORDS, ...options.words },
  };
}

let active = DEFAULT;

/** The locale in use now. */
export const currentLocale = (): Locale => active;

/** Run `draw` in a chart's, table's or card's locale. */
export function withLocale<T>(input: LocaleInput | undefined, draw: () => T): T {
  const before = active;
  active = resolve(input);
  try {
    return draw();
  } finally {
    active = before;
  }
}

/** `write` for later (an animation's frames), in the locale in use now. */
export function keepLocale<A extends unknown[], T>(write: (...args: A) => T): (...args: A) => T {
  const then = active;
  return (...args) => {
    const before = active;
    active = then;
    try {
      return write(...args);
    } finally {
      active = before;
    }
  };
}

/** One of the library's own words, with its `{…}` parts filled in. */
export function word(key: keyof LocaleWords, values: Record<string, unknown> = {}): string {
  return active.words[key]!.replace(/\{(\w+)\}/g, (part, name: string) =>
    name in values ? localNumber(values[name]) : part);
}

/** A value as text; a number with the locale's decimal separator, otherwise as JavaScript writes it. */
export function localNumber(value: unknown): string {
  const text = String(value);
  return typeof value === "number" && active.decimal !== "." ? text.replace(".", active.decimal) : text;
}
