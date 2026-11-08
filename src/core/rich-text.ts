/**
 * Text in pieces, each with its own weight, slant, underline and colour,
 * carried as an ordinary string so it passes through every label option
 * (formatters, sub labels, legend notes, centre text) unchanged: the
 * renderer draws it as <tspan>s and measures it piece by piece.
 *
 * Shape: RICH_START, then per run RUN_START, its style ("b,i,u,c=#hex,o=0.5"),
 * RUN_TEXT, its text. Plain strings are left alone.
 */

/** One piece of text and how it looks. */
export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Its colour; the label's own by default. */
  color?: string;
  /** 0–1. */
  opacity?: number;
  /** px. */
  size?: number;
}

const RICH_START = '';
const RUN_START = '';
const RUN_TEXT = '';
const MARKERS = /[-]/g;

/** Whether a string carries runs. */
export const isRich = (s: string): boolean => s.charCodeAt(0) === 0xe000;

/** Runs as a string any label option takes. Markers in the runs' own text
 *  are dropped; one plain run is the plain text. */
export function richText(runs: TextRun[]): string {
  const clean = runs.map((r) => ({ ...r, text: String(r.text ?? '').replace(MARKERS, '') })).filter((r) => r.text);
  if (!clean.length) return '';
  if (clean.length === 1 && !styled(clean[0])) return clean[0].text;
  return RICH_START + clean.map((r) => `${RUN_START}${styleOf(r)}${RUN_TEXT}${r.text}`).join('');
}

const styled = (r: TextRun) => !!(r.bold || r.italic || r.underline || r.color || r.size || (r.opacity != null && r.opacity < 1));

function styleOf(r: TextRun): string {
  const out: string[] = [];
  if (r.bold) out.push('b');
  if (r.italic) out.push('i');
  if (r.underline) out.push('u');
  if (r.color) out.push(`c=${r.color.replace(/[,=]/g, '')}`);
  if (r.opacity != null && r.opacity < 1) out.push(`o=${Math.max(0, r.opacity)}`);
  if (r.size) out.push(`s=${r.size}`);
  return out.join(',');
}

/** A string's runs: a plain string is one run. */
export function runsOf(s: string): TextRun[] {
  if (!isRich(s)) return s ? [{ text: s }] : [];
  return s
    .slice(1)
    .split(RUN_START)
    .filter(Boolean)
    .map((part) => {
      const at = part.indexOf(RUN_TEXT);
      const style = at < 0 ? '' : part.slice(0, at);
      const run: TextRun = { text: at < 0 ? part : part.slice(at + 1) };
      for (const bit of style.split(',')) {
        if (bit === 'b') run.bold = true;
        else if (bit === 'i') run.italic = true;
        else if (bit === 'u') run.underline = true;
        else if (bit.startsWith('c=')) run.color = bit.slice(2);
        else if (bit.startsWith('o=')) run.opacity = Number(bit.slice(2));
        else if (bit.startsWith('s=')) run.size = Number(bit.slice(2));
      }
      return run;
    });
}

/** The words alone. */
export const plainText = (s: string): string => (isRich(s) ? runsOf(s).map((r) => r.text).join('') : s);

/** The first `chars` characters, runs kept, and "…" in the last run's
 *  style when it was cut. */
export function richSlice(s: string, chars: number): string {
  if (!isRich(s)) return s.length > chars ? `${s.slice(0, Math.max(0, chars))}…` : s;
  const out: TextRun[] = [];
  let left = chars;
  for (const r of runsOf(s)) {
    if (left <= 0) break;
    if (r.text.length <= left) {
      out.push(r);
      left -= r.text.length;
    } else {
      out.push({ ...r, text: `${r.text.slice(0, left)}…` });
      left = 0;
      return richText(out);
    }
  }
  return plainText(s).length > chars && out.length ? richText([...out.slice(0, -1), { ...out[out.length - 1], text: `${out[out.length - 1].text}…` }]) : richText(out);
}

/** A run's SVG attributes over the text's own. */
export function runAttrs(r: TextRun): Record<string, string> {
  return {
    ...(r.bold ? { 'font-weight': '700' } : {}),
    ...(r.italic ? { 'font-style': 'italic' } : {}),
    ...(r.underline ? { 'text-decoration': 'underline' } : {}),
    ...(r.color ? { fill: r.color } : {}),
    ...(r.opacity != null && r.opacity < 1 ? { 'fill-opacity': String(r.opacity) } : {}),
    ...(r.size ? { 'font-size': `${r.size}px` } : {}),
  };
}

/** A string's lines, at its line breaks, each keeping its runs' style. */
export function richLines(s: string): string[] {
  if (!s.includes('\n')) return [s];
  if (!isRich(s)) return s.split(/\r?\n/);
  const lines: TextRun[][] = [[]];
  for (const run of runsOf(s)) {
    run.text.split(/\r?\n/).forEach((piece, i) => {
      if (i > 0) lines.push([]);
      if (piece) lines[lines.length - 1].push({ ...run, text: piece });
    });
  }
  return lines.map((l) => richText(l));
}
