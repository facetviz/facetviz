// Prints a version's section of CHANGELOG.md, and fails if there is none.
// GitHub shows a line break in release notes as one, so wrapped lines are joined;
// table rows stay on their own.
import { readFileSync } from 'node:fs';

const version = process.argv[2];
const lines = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8').split('\n');
const start = lines.findIndex((line) => line.startsWith('## ') && line.split(/\s+/)[1] === version);
const rest = start < 0 ? [] : lines.slice(start + 1);
const end = rest.findIndex((line) => line.startsWith('## '));
const section = end < 0 ? rest : rest.slice(0, end);

const notes = [];
for (const line of section) {
  const previous = notes.at(-1);
  const continues = line.trim() && previous?.trim() && !/^\s*(-|#|\|)/.test(line) && !/^\s*(#|\|)/.test(previous);
  if (continues) notes[notes.length - 1] = `${previous} ${line.trim()}`;
  else notes.push(line);
}

const text = notes.join('\n').trim();
if (!text) {
  console.error(`CHANGELOG.md has no notes for ${version}`);
  process.exit(1);
}
console.log(text);
